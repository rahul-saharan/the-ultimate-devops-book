# The Console, the CLI and SDKs

There are three ways to tell AWS what to do. All three do the same thing in the end: they send a request to AWS.

| Way | What it is | Best for |
|---|---|---|
| **Console** | The AWS website with buttons | Learning, looking around |
| **CLI** | Typed commands | Repeating tasks, being exact |
| **SDK** | A library inside your code | Apps that use AWS |

> [!jargon] Three short words
> **CLI** = command line interface. **SDK** = software development kit. **API** = the set of requests a service understands. The console, the CLI and the SDK all call the same APIs.

## The console

Open [console.aws.amazon.com](https://console.aws.amazon.com). Learn these four places first:

1. **Search bar** at the top. Type a service name. This is the fastest way to move.
2. **Region name** at the top right. Check it every time.
3. **Account menu** at the top right corner. Security settings and billing are here.
4. **CloudShell**, the small terminal icon. It opens a command line in your browser with the CLI already installed and logged in.

> [!tip] Start with CloudShell
> You can run almost every command in this book in CloudShell. No installation. CloudShell itself is free. You pay only for the things you create with it.

## Install the CLI on your computer

**Linux (including WSL on Windows):**

```bash
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install
```

**macOS and Windows:** download the installer from the [official page](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).

Check it:

```bash
aws --version
```

```output
aws-cli/2.41.2 Python/3.13.9 Linux/6.6 exe/x86_64
```

You need version 2.32.0 or newer for the login command below.

## Log in

```bash
aws login
```

Your browser opens. You choose your account, and the terminal is logged in. The login refreshes itself and lasts up to 12 hours. Then you run `aws login` again.

Check who you are:

```bash
aws sts get-caller-identity
```

```output
{
    "UserId": "AIDAEXAMPLEID",
    "Account": "111122223333",
    "Arn": "arn:aws:iam::111122223333:user/rahul"
}
```

If your company uses IAM Identity Center, use `aws configure sso` once, and then `aws sso login`.

> [!mistake] Saving access keys on your laptop
> Old tutorials tell you to create an **access key** and save it with `aws configure`. That key is a permanent password in a plain file. If you put it on GitHub by mistake, robots find it in minutes and start expensive servers. Use `aws login`. It gives short-lived keys that expire.

## How a command is built

```bash
aws ec2 describe-instances --region us-east-1 --output table
```

| Piece | Meaning |
|---|---|
| `aws` | the program |
| `ec2` | the service |
| `describe-instances` | the action |
| `--region`, `--output` | options |

Most actions start with one of these words: `describe` or `list` (look), `create` or `run` (make), `delete` or `terminate` (remove).

### Set a default Region

```bash
aws configure set region us-east-1
aws configure set output json
```

### Show only what you need

`--query` picks fields from the answer:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].[InstanceId,InstanceType,State.Name]" \
  --output table
```

### Get help

```bash
aws ec2 help
aws ec2 describe-instances help
```

## Use AWS from code

This Python program lists your S3 buckets. The library is called **boto3**.

```python file=list_buckets.py
import boto3

s3 = boto3.client("s3")

for bucket in s3.list_buckets()["Buckets"]:
    print(bucket["Name"])
```

Notice there is no password in the code. The SDK finds your login by itself. This is the correct way: **never write keys in code**.

## Which one should you use?

Use the console to learn a service the first time. Use the CLI when you do something twice. For real projects, write your setup in a file, so you can create it again any time. That is called infrastructure as code, and you will learn it in [CloudFormation](#/ch/cloudformation).

> [!cost] What does it cost?
> The console, the CLI and the SDKs are free. You pay for what they create.

## Summary

- The console, the CLI and the SDKs all do the same things.
- CloudShell is the easiest place to type commands.
- Log in with `aws login`. Do not save permanent access keys.
- `describe` and `list` commands only look. They do not change anything.

> [!exercise] Try it yourself
> Open CloudShell and run `aws sts get-caller-identity`. Then run `aws s3 ls`. An empty answer is fine. It means you have no buckets yet.
>
> **What you should see:** Three lines: `UserId`, `Account` and `Arn`. The ARN tells you **who** you are. If it ends with `:root`, you are the root user. Then create a normal admin user first, see [IAM](#/ch/iam-basics).
