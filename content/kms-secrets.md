# KMS and Secrets Manager: Keys and Passwords

Two simple questions in this chapter:

1. If someone steals a disk, can they read it?
2. Where does your program keep the database password?

## Encryption in one minute

**Encryption** changes readable data into nonsense. Only a person with the **key** can change it back.

```mermaid
flowchart LR
    A["Hello Asha"] -->|key| B["x9#kQ2!vb"]:::hl -->|same key| C["Hello Asha"]:::ok
```

There are two moments when data needs protection:

| Name | When | How in AWS |
|---|---|---|
| **At rest** | It lies on a disk | KMS keys |
| **In transit** | It moves in a cable | HTTPS (TLS) certificates, free from ACM |

## KMS: the safe for keys

**AWS Key Management Service** keeps your keys in special hardware. The key itself never leaves KMS. Other services ask KMS to use it.

There are three kinds of keys:

| Kind | Who controls it | Price | Use it when |
|---|---|---|---|
| **AWS owned** | AWS. You do not see it. | Free | The default for many services |
| **AWS managed** (`aws/s3`, `aws/ebs`) | AWS. You see it in your account. | No monthly fee | Simple projects |
| **Customer managed** | **You** | $1 per month + $0.03 per 10,000 uses | You need your own rules, or sharing with other accounts |

> [!key] For most projects
> The default encryption is good. S3 encrypts every new file automatically, free. For disks and databases, tick the encryption box when you create them. You need your own key only when you want to control **who** can use it.

Turn on encryption for all new disks in a Region:

```bash
aws ec2 enable-ebs-encryption-by-default
```

Create your own key:

```bash
aws kms create-key --description "customer files"
aws kms create-alias --alias-name alias/customer-files \
  --target-key-id 1234abcd-12ab-34cd-56ef-1234567890ab
aws kms enable-key-rotation --key-id 1234abcd-12ab-34cd-56ef-1234567890ab
```

**Rotation** makes new key material each year. Old data still opens.

> [!warning] Deleting a key destroys the data
> If you delete a KMS key, everything encrypted with it is **lost forever**. This is why AWS makes you wait 7 to 30 days. If you are not sure, **disable** the key and do not delete it.

> [!mistake] "Access denied" on a file that I can access
> With your own KMS key, a user needs **two** permissions: one for the file (`s3:GetObject`) and one for the key (`kms:Decrypt`). People often forget the second.

### An S3 tip that saves money

If you use a KMS key with S3, turn on **S3 Bucket Keys**. S3 then asks KMS much less often. AWS says that this can cut KMS request costs by up to 99%.

## Where to keep passwords

Not here:

- ❌ In the code
- ❌ In a Git repository, even a private one
- ❌ In a file on the server
- ❌ In a chat message

Use one of two services:

| | **Parameter Store** | **Secrets Manager** |
|---|---|---|
| Made for | Settings and simple secrets | Passwords and keys |
| Price | **Free** (standard) | $0.40 per secret per month |
| Changes the password automatically | No | **Yes** |
| Copy to other Regions | No | Yes |
| Size | 4 KB | 64 KB |

> [!tip] Simple rule
> Settings, and secrets that you change by hand: **Parameter Store**. Database passwords that should change automatically: **Secrets Manager**.

### Parameter Store

```bash
aws ssm put-parameter --name /shop/prod/api-key \
  --type SecureString --value "my-secret-value"

aws ssm get-parameter --name /shop/prod/api-key \
  --with-decryption --query Parameter.Value --output text
```

`SecureString` means encrypted. Names with `/` work like folders, so you can give a program access to `/shop/prod/*` only.

> [!note] Your terminal remembers
> A command with a secret stays in the history of your terminal. For real secrets, put the value in a file, use `--value file://secret.txt`, and delete the file. Or use the console.

### Secrets Manager

```screen
path: AWS Secrets Manager > Secrets > Store a new secret
title: Keep a password safe
panel: Secret type
tiles: *Credentials for Amazon RDS database {1} | Credentials for other database | Other type of secret {2}
input: User name = app
input: Password = ••••••••••••
select: Encryption key = aws/secretsmanager {3}
panel: Configure secret
input: Secret name = shop/prod/db {4}
panel: Configure rotation - optional
toggle: *Automatic rotation {5}
input: Schedule = 30 days
panel: Sample code {6}
buttons: Cancel | !Store {7}
---
1. **RDS.** Choose the database, and Secrets Manager can change the password there by itself.
2. **Other type.** For API keys. You can store several values in one secret.
3. [$] **Encryption key.** The normal key is free. An own KMS key costs $1 a month.
4. [+] **Secret name.** Use a path: app, environment, thing. Then a role can be allowed to read only `shop/prod/*`.
5. [+] **Rotation.** A new password every 30 days. Your app must read the secret again when the login fails.
6. **Sample code.** Shows how to read it in Python, Java, JavaScript and others.
7. [$] **Store.** $0.40 a month for each secret.
```

```bash
aws secretsmanager create-secret --name shop/prod/db \
  --secret-string '{"username":"app","password":"CHANGE-ME"}'
```

Read it in Python:

```python file=db_secret.py
import json
import boto3

client = boto3.client("secretsmanager")
_cache = None

def db_secret():
    global _cache
    if _cache is None:
        value = client.get_secret_value(SecretId="shop/prod/db")
        _cache = json.loads(value["SecretString"])
    return _cache
```

The `_cache` keeps the value in memory. So you do not pay for a call and wait each time.

The program needs no password to read the password. It uses its [IAM role](#/ch/iam-roles).

### Even better: no password

- **RDS can manage its own password** in Secrets Manager. Tick "Manage master credentials in AWS Secrets Manager", or use `--manage-master-user-password`.
- **IAM database authentication:** log in to RDS with an IAM role and a token that lives for 15 minutes.

## I put a secret on GitHub. What now?

1. **Change the secret first.** Deleting the commit is not enough. Bots copy it in seconds.
2. If it was an AWS key: make it **inactive** at once. Then follow [the emergency steps](#/ch/bill-emergency).
3. Look in CloudTrail to see if someone used it.
4. Move it to Secrets Manager or Parameter Store.

## What does it cost?

| Example | Per month |
|---|---|
| 20 settings in Parameter Store | $0 |
| 3 secrets in Secrets Manager | $1.20 |
| 50 secrets | $20.00 |
| One own KMS key, few uses | $1.00 |

> [!cost] Put related values in one secret
> A secret can hold JSON with user, password, host and port. That is one secret ($0.40), not four ($1.60).

## Clean up

```bash
aws ssm delete-parameter --name /shop/prod/api-key
aws secretsmanager delete-secret --secret-id shop/prod/db --recovery-window-in-days 7
aws kms schedule-key-deletion --key-id 1234abcd-12ab-34cd-56ef-1234567890ab \
  --pending-window-in-days 7
```

> [!exercise] Safe or not?
> 1. A password is in an environment variable of a Lambda function. Who can read it?
> 2. A colleague plans to delete an old KMS key, "nobody uses it". What do you check first?
> 3. You find an access key in the Git history, three years old. The file is deleted since long ago. Is it a problem?
> 4. 12 secrets that never change are in Secrets Manager, at $0.40 each. Is there a cheaper way?
>
> **Answers:** 1. Everybody who may look at the function in the console (`lambda:GetFunctionConfiguration`). Save only the **name** of the secret there, and let the code read it. 2. In CloudTrail, who used the key for `Decrypt` in the last months? First **disable** it and wait. Deleting is for ever, and all data under this key is lost. 3. Yes. Everybody with the repository can read the history. Turn off the key first, then clean up. 4. `SecureString` in Parameter Store costs nothing. You save $57.60 a year.

## Summary

- Encrypt data at rest with KMS and in transit with HTTPS.
- The default keys are good for most projects.
- Never put secrets in code. Use Parameter Store (free) or Secrets Manager.
- Deleting a KMS key destroys all data that uses it.

```quiz
Q: Which service can change a database password automatically?
A: Secrets Manager.
Q: A user can read the bucket but gets "access denied" on an encrypted file. Why?
A: The user probably has no kms:Decrypt permission for the key.
Q: You pushed an access key to GitHub and deleted it one minute later. Are you safe?
A: No. Make the key inactive at once, because bots copy keys in seconds.
```
