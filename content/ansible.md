# Ansible: Set Up Many Servers the Same Way

Terraform **creates** servers. But who installs the software **inside** them, on 30 old servers that nobody may delete? **Ansible** does. It connects with SSH, and makes each server look like your description. Nothing has to be installed on the servers, except Python.

About one in four job ads for DevOps names it, most of all in companies with many normal servers.

## Which tool for what?

| Tool | Its job | Like |
|---|---|---|
| **Terraform** | Create servers, networks, databases | Build the house |
| **Ansible** | Install and set up software in servers | Put in the furniture |
| **Docker** | Pack an app with everything | A caravan: furniture included |

> [!note] Do you need it in the cloud?
> If you use containers or Lambda: almost never. If you have EC2 servers that live for years, or servers in your own building: yes.

## The words

| Word | Meaning |
|---|---|
| **Inventory** | The list of servers, in groups |
| **Module** | One small tool: install a package, copy a file |
| **Task** | One use of a module |
| **Playbook** | A file with tasks for a group of servers |
| **Role** | A folder with tasks that you can use again |
| **Handler** | A task that runs only when something changed |

```arch
title: One computer talks to many
size: 5.6x3.2
node: you "Your computer|or a pipeline" 0,1.05 laptop:blue
node: pb "Playbook|what I want" 1.7,1.05 file:purple
node: a "web1" 4,0 server:green
node: b "web2" 4,1.05 server:green
node: c "db1" 4,2.1 db:orange
edge: you > pb
edge: pb > a "SSH"
edge: pb > b
edge: pb > c
```

## Install

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install ansible
```

On Windows, use WSL.

## The inventory

```yaml file=inventory.yaml
web:
  hosts:
    web1:
      ansible_host: 10.0.1.11
    web2:
      ansible_host: 10.0.1.12
  vars:
    ansible_user: ec2-user
db:
  hosts:
    db1:
      ansible_host: 10.0.21.7
  vars:
    ansible_user: ec2-user
```

Is everybody there?

```bash
ansible all -i inventory.yaml -m ping
```

```output
web1 | SUCCESS => { "ping": "pong" }
web2 | SUCCESS => { "ping": "pong" }
```

## The first playbook

```yaml file=site.yaml
- name: Web servers
  hosts: web
  become: true
  vars:
    site_title: Our shop
  tasks:
    - name: Install nginx
      ansible.builtin.package:
        name: nginx
        state: present

    - name: Write the page
      ansible.builtin.template:
        src: index.html.j2
        dest: /usr/share/nginx/html/index.html
        owner: root
        group: root
        mode: "0644"

    - name: Write the settings
      ansible.builtin.copy:
        src: shop.conf
        dest: /etc/nginx/conf.d/shop.conf
        mode: "0644"
      notify: Reload nginx

    - name: Start nginx now and after a restart
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true

  handlers:
    - name: Reload nginx
      ansible.builtin.service:
        name: nginx
        state: reloaded
```

`become: true` means: use `sudo`.

The template can use variables and facts about the server:

```html file=index.html.j2
<h1>{{ site_title }}</h1>
<p>Served by {{ inventory_hostname }} with {{ ansible_facts['processor_vcpus'] }} CPUs</p>
```

```text file=shop.conf
server_tokens off;
```

Run it:

```bash
ansible-playbook -i inventory.yaml site.yaml --check --diff
ansible-playbook -i inventory.yaml site.yaml
```

`--check` changes nothing. It only shows what would happen, like `terraform plan`.

```output
PLAY RECAP *********************************************************
web1 : ok=6  changed=5  unreachable=0  failed=0
web2 : ok=6  changed=5  unreachable=0  failed=0
```

Run it a second time. Now it says `changed=0`. That is the most important idea in Ansible.

> [!key] Idempotent
> You describe the **result** ("nginx is installed"), not the steps ("install nginx"). If the result is already there, Ansible does nothing. So you can run the same playbook every day.

> [!mistake] Shell for everything
> `ansible.builtin.shell: dnf install -y nginx` works, but Ansible cannot know whether something changed. Use the right module. There are modules for packages, files, users, services, cron and much more.

## Update servers one after the other

```yaml file=update.yaml
- name: Update without a pause
  hosts: web
  become: true
  serial: 1
  tasks:
    - name: Install security updates
      ansible.builtin.dnf:
        name: "*"
        state: latest
        security: true

    - name: Is a restart needed?
      ansible.builtin.command: needs-restarting -r
      register: restart
      changed_when: false
      failed_when: restart.rc not in [0, 1]

    - name: Restart
      ansible.builtin.reboot:
        reboot_timeout: 600
      when: restart.rc == 1

    - name: Wait until the site answers
      ansible.builtin.uri:
        url: http://localhost/
      register: answer
      until: answer.status == 200
      retries: 10
      delay: 5
```

`serial: 1` takes one server at a time. If the site does not answer after the update, Ansible stops, and the other servers still work.

## Secrets

Never write a password into a playbook. **Ansible Vault** encrypts a file:

```bash
ansible-vault create secrets.yaml
ansible-playbook -i inventory.yaml site.yaml -e @secrets.yaml --ask-vault-pass
```

On AWS you can also read from Secrets Manager with a lookup.

## Ansible and AWS

The list of servers changes all the time in the cloud. Do not write it by hand. A **dynamic inventory** asks AWS:

```yaml file=aws_ec2.yaml
plugin: amazon.aws.aws_ec2
regions: [us-east-1]
filters:
  instance-state-name: running
keyed_groups:
  - key: tags.role
    prefix: role
```

```bash
ansible-galaxy collection install amazon.aws
ansible-inventory -i aws_ec2.yaml --graph
```

Every server with the tag `role = web` is now in the group `role_web`.

## Practice without servers

You can use containers as pretend servers. This is free and fast:

```bash
docker run -d --name web1 python:3.14-slim sleep infinity
ansible all -i 'web1,' -c community.docker.docker -m ansible.builtin.setup -a 'filter=ansible_distribution*'
docker rm -f web1
```

## Mistakes

| Mistake | Better |
|---|---|
| One playbook with 900 lines | Use roles: `roles/nginx`, `roles/users` |
| Run on all servers at once | `--limit web1` first, then `serial` |
| Nobody tests | `--check --diff`, and `ansible-lint` in the pipeline |
| Change servers by hand between two runs | The next run changes it back, or worse, does not |

> [!exercise] Your first real playbook
> Write a playbook that creates a user `deploy`, puts your public SSH key into its account, and forbids login with a password. Modules: `ansible.builtin.user`, `ansible.posix.authorized_key`, `ansible.builtin.lineinfile`. Run it two times. The second time must say `changed=0`.
>
> **One good answer:**
>
> ```yaml
> - hosts: all
>   become: true
>   tasks:
>     - ansible.builtin.user: { name: deploy, shell: /bin/bash }
>     - ansible.posix.authorized_key:
>         user: deploy
>         key: "{{ lookup('file', '~/.ssh/id_ed25519.pub') }}"
>     - ansible.builtin.lineinfile:
>         path: /etc/ssh/sshd_config
>         regexp: '^#?PasswordAuthentication'
>         line: PasswordAuthentication no
>         validate: /usr/sbin/sshd -t -f %s
>       notify: reload ssh
>   handlers:
>     - name: reload ssh
>       ansible.builtin.service: { name: ssh, state: reloaded }
> ```
>
> Keep your open connection until you tested the new login in a second window. The line `validate` checks the file before it is saved, so a mistake cannot lock you out. On cloud servers, a file in `/etc/ssh/sshd_config.d/` can win over yours. Check with `sudo sshd -T | grep -i passwordauth`.

## Summary

- Terraform builds servers, Ansible sets them up inside.
- A playbook describes the result. Running it twice does no harm.
- `--check --diff` first, then `serial` for real servers.
- For containers and serverless, you usually do not need it.

```quiz
Q: What does a handler do?
A: It runs only when a task reported a change, for example reload nginx after new settings.
Q: The second run shows changed=3. Is that good?
A: No. Something is not idempotent. Usually a shell task instead of the right module.
Q: Do you need to install Ansible on the servers?
A: No. They need only SSH and Python.
```
