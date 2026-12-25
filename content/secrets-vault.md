# Secrets Everywhere: SOPS, Vault and Kubernetes

A **secret** is a value that opens a door: a database password, an API key, a private certificate. Most break-ins do not need a genius. Somebody found a key in a Git repository, a chat, or an old log. In this chapter you learn three tools that solve this, on your own computer: encrypted files with **SOPS**, a central store with **Vault**, and the way into **Kubernetes**.

The AWS way, with Secrets Manager and Parameter Store, is in [KMS and Secrets Manager](#/ch/kms-secrets).

## Four steps, from bad to very good

```arch
title: Each step makes a stolen secret less useful
size: 6.2x1.9
node: a "In the code|for ever, for all" 0.1,0.3 code:red
node: b "Encrypted file|in Git, safe" 1.75,0.3 lock:orange
node: c "Central store|with a log" 3.4,0.3 key:blue
node: d "Short-lived|gone in one hour" 5.05,0.3 clock:green
edge: a > b
edge: b > c
edge: c > d
step: a | A password in the code is in every copy, in every backup, and in the history of Git.
step: a > b | Encrypted, it can stay in Git. Only people and machines with the key can read it.
step: b > c | In a central store, each program gets only its own secrets. A log shows who read what.
step: c > d | The best secret is made only when it is needed, and dies soon after. If somebody steals it, it does not work any more.
```

And step zero is even better: **no secret at all**. If your program runs in AWS and talks to AWS, use a role. See [IAM roles](#/ch/iam-roles).

## SOPS: encrypted files in Git

**SOPS** encrypts only the **values** of a YAML or JSON file. The names stay readable, so a pull request still makes sense. It needs a key, for example from **age**, a small modern encryption tool.

```bash
sudo apt install -y age      # macOS: brew install age sops
curl -fsSLo sops https://github.com/getsops/sops/releases/download/v3.13.3/sops-v3.13.3.linux.amd64
sudo install -m 755 sops /usr/local/bin/sops
```

Make a key pair, one time for each person or machine:

```bash
mkdir -p ~/.config/sops/age
age-keygen -o ~/.config/sops/age/keys.txt
```

```output
Public key: age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p
```

The **public** key may be seen by everybody. It can only lock. The file `keys.txt` is the **private** key. It opens. It never goes into Git. (New versions of age make a very long key that starts with `age1pq`. It is also safe against future quantum computers, and works the same.)

Tell SOPS which files to encrypt, and for whom:

```yaml file=.sops.yaml
creation_rules:
  - path_regex: secrets\.yaml$
    age: >-
      age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p
```

```bash
cat > secrets.yaml <<'EOF'
db_user: shop_app
db_password: correct-horse-battery
EOF
sops encrypt -i secrets.yaml
cat secrets.yaml
```

```output
db_user: ENC[AES256_GCM,data:vSqgZLfuZWo=,iv:TXou9D2vfhd4sgaWMZGhxF7QTZP8qp...
db_password: ENC[AES256_GCM,data:pW2ek4UA5RuEE7TUYUu1YuliMPPP,iv:9MC3AgAH4y...
sops:
    age:
        - enc: ...
```

This file can go into Git. The work with it is easy:

| Command | What it does |
|---|---|
| `sops edit secrets.yaml` | Opens your editor with the readable text, and encrypts again when you save |
| `sops decrypt secrets.yaml` | Shows everything |
| `sops decrypt --extract '["db_password"]' secrets.yaml` | Shows one value |
| `sops exec-env secrets.yaml './start.sh'` | Starts a program with the values as environment variables. Nothing is written to the disk. |
| `sops updatekeys secrets.yaml` | A new person came, or one left: encrypt for the new list |

In a company, take a **KMS key** instead of age: `kms: arn:aws:kms:...` in `.sops.yaml`. Then IAM decides who can open the file, and CloudTrail writes it down. Argo CD and Flux can read SOPS files too, so it fits well with [GitOps](#/ch/helm-gitops).

> [!mistake] The person left, but still knows the password
> `updatekeys` closes the file for them from today. But they could have copied the values yesterday, and the old version is in the Git history. So when somebody leaves, **change the passwords**, not only the keys.

## Vault: a central store

SOPS is good for one team. With 30 teams and 500 services, you want one place with rules and a log. The most famous tool is **HashiCorp Vault**. It is in many job ads.

> [!note] Vault and OpenBao
> In 2023, HashiCorp changed the licence of Vault. It is not open source any more, but free for normal use inside a company. **OpenBao** is the open source copy, from the Linux Foundation. The commands are the same: `bao` here, `vault` there. This book uses OpenBao.

Start one for practice, together with a database:

```bash
docker network create lab
docker run -d --name shop-db --network lab \
  -e POSTGRES_PASSWORD=learn -e POSTGRES_DB=shop postgres:17
docker run -d --name bao --network lab --cap-add IPC_LOCK \
  -e BAO_DEV_ROOT_TOKEN_ID=root -e BAO_ADDR=http://127.0.0.1:8200 \
  openbao/openbao:2.7 server -dev -dev-listen-address=0.0.0.0:8200
docker exec -it -e BAO_TOKEN=root bao sh
```

> [!warning] -dev is only for practice
> The development mode keeps everything in memory and has the password `root`. When it stops, all is gone.

### Write and read

You are now in the shell of the container:

```bash
bao kv put secret/shop/prod payment_key=test_123
bao kv get -field=payment_key secret/shop/prod
bao kv put secret/shop/prod payment_key=test_456
bao kv get -version=1 -field=payment_key secret/shop/prod
```

```output
test_123
test_123
```

The store keeps old versions. If a new key was wrong, you can go back.

### Rules: who may read what

```bash
bao policy write shop-read - <<'EOF'
path "secret/data/shop/prod" {
  capabilities = ["read"]
}
EOF
TOKEN="$(bao token create -policy=shop-read -ttl=1h -field=token)"
BAO_TOKEN="$TOKEN" bao kv get -field=payment_key secret/shop/prod
BAO_TOKEN="$TOKEN" bao kv put secret/shop/prod payment_key=x
```

```output
test_456
Error writing data to secret/data/shop/prod: Error making API request.
Code: 403. Errors:
	* permission denied
```

This token can read one path, for one hour, and nothing else. In real life, programs do not get a token by hand. They prove who they are: with their Kubernetes service account, their AWS role, or OIDC from the pipeline.

### The best part: passwords that live for one hour

Now the store gets the right to create database users:

```bash
bao secrets enable database
bao write database/config/shop \
  plugin_name=postgresql-database-plugin allowed_roles=reader \
  connection_url='postgresql://{{username}}:{{password}}@shop-db:5432/shop?sslmode=disable' \
  username=postgres password=learn

bao write database/roles/reader db_name=shop default_ttl=1m max_ttl=5m \
  creation_statements="CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}'; GRANT pg_read_all_data TO \"{{name}}\";"

bao read database/creds/reader
```

```output
Key                Value
---                -----
lease_id           database/creds/reader/1fpHoCV9kLc4CUPCAQWjbUIc
lease_duration     1m
password           gY8hGdX2HVTNOb-02hUB
username           v-token-reader-pSNgoqYjEiZ1sDLjOm0e-1798196957
```

This user did not exist one second ago. Look into the database now, and again after one minute (from your normal terminal):

```bash
docker exec shop-db psql -U postgres -d shop -c '\du'
```

After one minute, the user is **gone**. In my test it was exactly 60 seconds. Think about what this means:

- Every program has its **own** user. The log of the database shows who did what.
- A stolen password in an old log is worthless.
- Nobody must "rotate" passwords any more. They end by themselves.

```arch
title: A user that exists only for one hour
size: 6.2x2.7
node: a "Your app|with its own identity" 0.2,0.1 server:blue
node: v "Vault, OpenBao|rules and log" 2.6,0.1 key:purple
node: d "Database" 5,0.1 db:teal
node: l "Audit log|who, what, when" 2.6,1.6 book:grey
node: e "Ends|after one hour" 5,1.6 clock:green
edge: a > v "1. who am I" both
edge: v > d "2. new user"
edge: v > l
edge: d > e
step: a > v | The app proves who it is, for example with its Kubernetes identity.
step: v > d | The store creates a new user with small rights, and gives the name and the password to the app.
step: v > l | Each request is written down. You can answer "who read this?" later.
step: d > e | After the time ends, the store deletes the user.
```

### Running it for real

Vault is a system that everybody needs all the time. In production it needs at least three copies, backups, and an answer for the **unseal**: after a restart it is locked, and needs a key, best from a cloud KMS. Also turn on the **audit log**. This is work for a platform team. For a small team, the secret service of your cloud is the better choice.

## Secrets in Kubernetes

A Kubernetes `Secret` is only base64, not a safe. So you do not write it by hand. The **External Secrets Operator** copies it from your store into the cluster, and keeps it up to date:

```yaml file=external-secret.yaml
apiVersion: external-secrets.io/v1
kind: SecretStore
metadata:
  name: shop-store
spec:
  provider:
    aws:
      service: SecretsManager
      region: us-east-1
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: shop-db
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: shop-store
    kind: SecretStore
  target:
    name: shop-db
  data:
    - secretKey: password
      remoteRef:
        key: shop/prod/db
        property: password
```

- **`SecretStore`** says where the real store is. On EKS, the operator gets its rights from an IAM role, without a key.
- **`ExternalSecret`** says what to copy. Only this text is in Git, and it has no secret in it.
- For Vault or OpenBao, only the block `provider` changes:

```yaml
  provider:
    vault:
      server: https://vault.example.com
      path: secret
      version: v2
      auth:
        kubernetes:
          mountPath: kubernetes
          role: shop
```

> [!tip] The app must notice the change
> The operator updates the Secret, but a running Pod keeps its old environment variables. Mount the Secret as a **file**, because files are updated after about a minute. Or restart the Pods when it changes: the small tool *Reloader* does this.

## Which one should I take?

| Situation | Take |
|---|---|
| Your program runs in the cloud and uses the cloud | A **role**. No secret. |
| Small team, GitOps, few secrets | **SOPS** with KMS |
| Everything in one cloud | **Secrets Manager**, Azure **Key Vault**, Google **Secret Manager** |
| Many teams, several clouds, own data center | **Vault** or **OpenBao** |
| Passwords of people | A **password manager** such as Bitwarden or 1Password, not a tool from this table |

> [!cost] Prices
> SOPS and age are free. A KMS key for SOPS is $1 a month. AWS Secrets Manager is $0.40 for each secret and month: 200 secrets are $80. Vault costs nothing as a program, but three servers, backups and the time of a person are quickly $500 or more a month.

## A secret was in Git. What now?

It happens to everybody once. The order is important:

1. **Make it worthless.** Create a new key and disable the old one. Now, before everything else. Robots find keys on GitHub in less than a minute.
2. **Look at the logs.** Was the old key used by somebody else? In AWS: CloudTrail.
3. **Clean the repository**, if you want. This is the least important step, because copies exist.
4. **Stop the next one.** Turn on *push protection* in GitHub, and use `gitleaks` before each commit. See [Security in the Pipeline](#/ch/devsecops).
5. Write a short postmortem **without blame**. Otherwise the next person hides it.

> [!exercise] Choose and explain
> 1. A colleague deletes the file with the password, makes a new commit and says: "Fixed." Is it?
> 2. Your GitHub Actions workflow deploys to AWS with an access key from the repository secrets. What is better?
> 3. An app reads its database user from Vault, valid for one hour. After 61 minutes, all requests fail. What was forgotten?
> 4. Why is it useful that SOPS does not encrypt the names?
>
> **Answers:** 1. No. The old commit still has it, and somebody may have copied it already. Change the password first. 2. OIDC with a role. Then there is no key that can be stolen. 3. The app must renew the lease, or get a new user and open new connections before the time ends. Test this with a very short time, such as one minute. 4. In a pull request, you see **which** value changed, for example `db_password`, without seeing the value itself.

## Clean up

```bash
docker rm -f bao shop-db
docker network rm lab
```

## Summary

- Best is no secret (a role), then a short-lived one, then a store, then an encrypted file.
- SOPS encrypts values in files, so they can live in Git.
- Vault and OpenBao give each program its own short-lived user, and write a log.
- In Kubernetes, the External Secrets Operator copies from the store. Git has only the names.
- A leaked secret: first make it worthless, then clean up.

```quiz
Q: What is the first thing to do when a key was pushed to GitHub?
A: Make it worthless: create a new one and disable the old one. Cleaning the Git history comes later.
Q: What is a dynamic secret?
A: A user or key that the store creates at the moment when somebody needs it, and deletes after a short time.
Q: Is a Kubernetes Secret encrypted?
A: Its value is only base64, which everybody can read. Limit the access, encrypt etcd with KMS, and keep the real value in a store.
```
