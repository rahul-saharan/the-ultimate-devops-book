# Appendix F: DevOps Commands on One Page

The commands that you need most. Each block goes from simple to special. For AWS commands, see [AWS CLI commands](#/ch/appendix-cli).

## Linux

```bash
# Where am I, what is here?
pwd; ls -lah; cd /var/log
tree -L 2

# Read and search
less app.log                   # q = quit, /word = search
tail -f app.log                # follow
grep -rn "timeout" .           # in all files, with line numbers
find / -name "*.conf" 2>/dev/null

# Who uses the machine?
uptime; free -h; df -h
top                            # P = by CPU, M = by memory, q = quit
du -xh / 2>/dev/null | sort -h | tail

# Services
systemctl status nginx
sudo systemctl restart nginx
journalctl -u nginx --since "10 min ago"

# Network
ss -ltnp                       # who listens on which port
curl -v http://localhost:8080
dig +short example.com
nc -zv -w 3 db.internal 5432

# Rights
chmod 640 file; chown app:app file
id; sudo -l
```

## Git

```bash
git status
git switch -c fix/login        # new branch
git add -p                     # choose piece by piece
git commit -m "Fix login"
git push -u origin fix/login

git pull --rebase
git log --oneline --graph -20
git diff main...HEAD           # what is in my branch?

# Repair
git restore file.txt           # forget my change
git restore --staged file.txt  # take out of the next commit
git commit --amend             # change the last commit (not pushed yet)
git revert 3f9a1c2             # undo a pushed commit
git stash; git stash pop       # put away for a moment
git reflog                     # find "lost" commits
git bisect start               # which commit broke it?
```

## Docker

```bash
docker build -t app:v1 .
docker run --rm -p 8080:8080 --env-file .env app:v1
docker ps -a
docker logs -f --tail 50 app
docker exec -it app sh
docker inspect app --format '{{.State.ExitCode}} {{.State.OOMKilled}}'
docker stats

docker compose up -d --build
docker compose logs -f api
docker compose down            # add -v to delete the data too

docker system df               # how much space?
docker system prune            # delete what is not used
```

## kubectl

```bash
kubectl config get-contexts
kubectl config use-context kind-shop   # check this BEFORE you delete!
kubectl config set-context --current --namespace shop

kubectl get pods -o wide
kubectl get all
kubectl describe pod api-abc           # read the Events at the end
kubectl logs api-abc --previous        # before the last crash
kubectl logs -l app=api --tail 20 -f
kubectl exec -it api-abc -- sh
kubectl port-forward svc/api 8080:80
kubectl get events --sort-by .lastTimestamp

kubectl apply -f app.yaml
kubectl diff -f app.yaml
kubectl apply -k overlays/prod
kubectl rollout status deployment/api
kubectl rollout undo deployment/api
kubectl rollout restart deployment/api
kubectl scale deployment/api --replicas 3
kubectl top pods

kubectl auth can-i delete pods --as system:serviceaccount:shop:api
kubectl debug -it api-abc --image=busybox:1.37 --target=api
kubectl explain deployment.spec.strategy
```

## Helm

```bash
helm repo add NAME URL; helm repo update
helm show values REPO/CHART > values.yaml
helm upgrade --install api ./chart -n shop -f prod.yaml
helm list -A
helm history api -n shop
helm rollback api 3 -n shop
helm template api ./chart -f prod.yaml   # only show the YAML
helm uninstall api -n shop
```

## Terraform

```bash
terraform init
terraform fmt -recursive
terraform validate
terraform plan -out plan.bin
terraform apply plan.bin
terraform output -raw url
terraform state list
terraform state show aws_instance.web
terraform apply -replace=aws_instance.web
terraform plan -refresh-only   # what changed by hand?
terraform test
terraform destroy
```

## Ansible

```bash
ansible all -i inventory.yaml -m ping
ansible-playbook -i inventory.yaml site.yaml --check --diff
ansible-playbook -i inventory.yaml site.yaml --limit web1
ansible-vault edit secrets.yaml
```

## Text and data

```bash
grep -c ERROR app.log                          # how many lines
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head
sed 's/old/new/g' file                         # show it with the change
jq -r '.items[].name' data.json                # one field from JSON
yq '.services.web.image' compose.yaml          # the same for YAML
```

## PostgreSQL (psql)

```bash
psql "postgres://user@host:5432/shop"
\dt                      # all tables
\d orders                # columns and indexes of one table
\x                       # wide rows under each other
\q                       # quit
```

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 7;
SELECT pid, state, wait_event_type, left(query, 60) FROM pg_stat_activity;
SELECT pg_cancel_backend(1234);     -- stop one query politely
```

## Python

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uv sync && uv run pytest               # the same with uv, faster
ruff check --fix . && ruff format .
python3 -m http.server 8000            # a small web server for this folder
```

## A slow server

```bash
uptime; vmstat 1 5; free -m
iostat -xz 1 3                         # package: sysstat
pidstat 1 5                            # which program
ss -s; ss -tnp state established | head
sudo strace -f -p PID -e trace=network
dmesg -T | tail                        # did Linux kill something?
```

## Secrets

```bash
sops encrypt -i secrets.yaml
sops edit secrets.yaml
kubectl create secret generic db --from-literal=password=abc --dry-run=client -o yaml
gitleaks git .                         # is there a secret in the history?
```

## Azure (az)

```bash
az login
az account show
az group list -o table
az resource list -g my-group -o table
az vm list -d -o table
az vm deallocate -g my-group -n my-vm    # stop paying for the server
az storage blob list --account-name NAME -c files --auth-mode login -o table
az containerapp logs show -g my-group -n app --tail 20
az group delete -n my-group --yes        # deletes EVERYTHING in it
```

## Google Cloud (gcloud)

```bash
gcloud auth login
gcloud config list
gcloud projects list
gcloud compute instances list
gcloud compute ssh my-vm --zone us-central1-a
gcloud run services list
gcloud run services logs read app --region us-central1 --limit 20
gcloud storage ls gs://my-bucket
gcloud projects delete my-project        # deletes EVERYTHING in it
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Everything is fine |
| 1 | A normal error. Read the log. |
| 126 | The file is there, but may not run (`chmod +x`) |
| 127 | Command not found |
| 130 | You pressed Ctrl+C |
| 137 | Killed (SIGKILL). Often: out of memory |
| 139 | The program crashed (segmentation fault) |
| 143 | Stopped politely (SIGTERM) |

## Ports

| Port | Used by |
|---|---|
| 22 | SSH |
| 53 | DNS |
| 80 / 443 | HTTP / HTTPS |
| 3000 | Grafana, many Node.js apps |
| 3306 / 5432 / 1433 | MySQL / PostgreSQL / SQL Server |
| 5672 / 15672 | RabbitMQ / its web page |
| 6379 | Redis |
| 6443 | Kubernetes API |
| 8200 | Vault, OpenBao |
| 9090 | Prometheus |
| 9092 | Kafka |
| 9200 | OpenSearch |
| 27017 | MongoDB |

## Cron

```text
 ┌ minute (0-59)
 │ ┌ hour (0-23)
 │ │ ┌ day of the month (1-31)
 │ │ │ ┌ month (1-12)
 │ │ │ │ ┌ day of the week (0 = Sunday)
 30 2 * * 1    every Monday at 02:30
 */5 * * * *   every 5 minutes
 0 9 1 * *     on the first day of each month at 09:00
```

EventBridge in AWS uses **six** fields, and a `?`: `cron(30 2 ? * MON *)`.

> [!tip] Three commands that explain other commands
> `man ls`, `kubectl explain pod.spec`, and `tldr tar` (install `tldr` first: short examples in place of long manuals).

## Summary

- Before you delete, check **where** you are: `kubectl config current-context`, `aws sts get-caller-identity`, `az account show`.
- Print this page, or open it in a second window while you work.
