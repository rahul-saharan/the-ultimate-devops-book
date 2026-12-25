# Appendix B: Commands You Will Use Often

Copy, change the names and run. Commands marked with ⚠️ **delete or stop** something.

## Who and where am I?

```bash
aws login                         # log in with the browser
aws sts get-caller-identity       # which user and account?
aws configure get region          # which Region?
aws configure list                # where do the settings come from?
```

## Options for every command

| Option | What it does |
|---|---|
| `--region eu-west-1` | Use another Region once |
| `--profile work` | Use another account |
| `--output table` | Easy to read |
| `--output text` | Good for scripts |
| `--query "..."` | Show only some fields |
| `--dry-run` | EC2 only: check permission, do nothing |
| `--no-cli-pager` | Do not open the pager |
| `help` | `aws ec2 run-instances help` |

## S3

```bash
aws s3 ls                                     # list buckets
aws s3 ls s3://my-bucket --recursive --human-readable --summarize
aws s3 cp file.txt s3://my-bucket/
aws s3 sync ./folder s3://my-bucket/folder    # only changes
aws s3 presign s3://my-bucket/file.pdf --expires-in 3600
aws s3 rm s3://my-bucket/old/ --recursive --dryrun
aws s3 rm s3://my-bucket/old/ --recursive     # ⚠️ deletes
```

## EC2

```bash
aws ec2 describe-instances --output table \
  --query "Reservations[].Instances[].[InstanceId,InstanceType,State.Name,PublicIpAddress]"
aws ssm start-session --target i-0abc1234          # log in without SSH
aws ec2 start-instances --instance-ids i-0abc1234
aws ec2 stop-instances --instance-ids i-0abc1234       # ⚠️
aws ec2 terminate-instances --instance-ids i-0abc1234  # ⚠️ deletes
aws ec2 describe-instance-types --instance-types t4g.small \
  --query "InstanceTypes[].[VCpuInfo.DefaultVCpus,MemoryInfo.SizeInMiB]"
```

Latest Amazon Linux image for ARM:

```bash
aws ssm get-parameter --query Parameter.Value --output text \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64
```

## Network

```bash
aws ec2 describe-vpcs --query "Vpcs[].[VpcId,CidrBlock,IsDefault]" --output table
aws ec2 describe-subnets --output table \
  --query "Subnets[].[SubnetId,AvailabilityZone,CidrBlock,MapPublicIpOnLaunch]"
aws ec2 describe-nat-gateways --query "NatGateways[].[NatGatewayId,State]" --output table
aws ec2 authorize-security-group-ingress --group-id sg-0abc1234 \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
```

## Lambda and logs

```bash
aws lambda list-functions --query "Functions[].[FunctionName,Runtime]" --output table
aws lambda invoke --function-name my-function \
  --cli-binary-format raw-in-base64-out --payload '{"name":"Asha"}' out.json
aws lambda update-function-code --function-name my-function --zip-file fileb://code.zip
aws lambda put-function-concurrency --function-name my-function \
  --reserved-concurrent-executions 0               # ⚠️ stops the function
aws logs tail /aws/lambda/my-function --follow --since 15m
```

## Databases

```bash
aws rds describe-db-instances --output table \
  --query "DBInstances[].[DBInstanceIdentifier,DBInstanceClass,DBInstanceStatus]"
aws rds create-db-snapshot --db-instance-identifier shop-db \
  --db-snapshot-identifier shop-db-before-change
aws dynamodb list-tables
aws dynamodb get-item --table-name shop --key '{"pk":{"S":"USER#1"},"sk":{"S":"PROFILE"}}'
```

## Containers

```bash
aws ecr get-login-password | docker login --username AWS \
  --password-stdin 111122223333.dkr.ecr.us-east-1.amazonaws.com
aws ecs list-services --cluster web
aws ecs update-service --cluster web --service shop --force-new-deployment
aws ecs update-service --cluster web --service shop --desired-count 0   # ⚠️
```

## Stacks

```bash
aws cloudformation deploy --template-file app.yaml --stack-name app \
  --capabilities CAPABILITY_IAM
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
  --query "StackSummaries[].StackName"
aws cloudformation delete-stack --stack-name app       # ⚠️ deletes everything in it
```

## Cost

```bash
# this month, by service ($0.01 for each request)
aws ce get-cost-and-usage --granularity MONTHLY --metrics UnblendedCost \
  --time-period Start=$(date +%Y-%m-01),End=$(date -d tomorrow +%Y-%m-%d) \
  --group-by Type=DIMENSION,Key=SERVICE --output table \
  --query "ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]"

aws budgets describe-budgets --account-id 111122223333 \
  --query "Budgets[].[BudgetName,BudgetLimit.Amount,CalculatedSpend.ActualSpend.Amount]"
```

On a Mac, use `$(date -v+1d +%Y-%m-%d)` for tomorrow.

## `--query` in five examples

| You write | You get |
|---|---|
| `Vpcs[0].VpcId` | The first one |
| `Vpcs[].VpcId` | All of them |
| `Vpcs[].[VpcId,CidrBlock]` | Two fields of each |
| ``Volumes[?Size>`100`].VolumeId`` | Only those over 100 GB |
| `length(Vpcs)` | How many |

## Common errors

| Message | Meaning |
|---|---|
| `Unable to locate credentials` | You are not logged in. Run `aws login`. |
| `ExpiredToken` | The login is too old. Log in again. |
| `AccessDenied` / `UnauthorizedOperation` | Your user or role does not have this permission |
| `You must specify a region` | Run `aws configure set region us-east-1` |
| `ThrottlingException` | Too many requests. Wait and try again. |
| `InvalidAMIID.NotFound` | The image is in another Region |
| `VcpuLimitExceeded` | Ask for a higher limit in Service Quotas |
