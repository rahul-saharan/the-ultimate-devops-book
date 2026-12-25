# Python with AWS: Small Tools That Save Hours

Bash is good for starting programs. For lists, JSON and decisions, use **Python**. The library **boto3** can do everything that the AWS console can do. In this chapter you write four small tools that are useful in a real job.

You need the basics from [Python From Zero](#/ch/python-start) and [Files, APIs and Errors](#/ch/python-files-apis), and an [AWS account](#/ch/aws-account).

## Set up

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install boto3
aws login
```

A **virtual environment** (`.venv`) is a private folder for the libraries of one project.

boto3 finds your login by itself: from `aws login`, from environment variables, or from the role of the server. **Never write a key into the code.**

## The first call

```python file=whoami.py
import boto3

sts = boto3.client("sts")
me = sts.get_caller_identity()
print(me["Account"], me["Arn"])
```

You make a **client** for a service, call a function, and get a **dictionary** back. That is the pattern for all services.

| CLI | boto3 |
|---|---|
| `aws s3api list-buckets` | `boto3.client("s3").list_buckets()` |
| `aws ec2 describe-instances` | `boto3.client("ec2").describe_instances()` |
| `aws sqs send-message` | `boto3.client("sqs").send_message(...)` |

## The mistake that everybody makes once: pages

AWS gives long lists in **pages**, for example 1,000 files at a time. If you call the function once, you see only the first page, and your report is wrong without any error.

Use a **paginator**:

```python file=bucket_size.py
"""How big is a bucket, and which folder uses the space?"""
import sys
from collections import Counter

import boto3


def sizes(bucket: str) -> Counter:
    s3 = boto3.client("s3")
    total: Counter = Counter()
    for page in s3.get_paginator("list_objects_v2").paginate(Bucket=bucket):
        for item in page.get("Contents", []):
            folder = item["Key"].split("/")[0] if "/" in item["Key"] else "(top)"
            total[folder] += item["Size"]
    return total


if __name__ == "__main__":
    for folder, size in sizes(sys.argv[1]).most_common(10):
        print(f"{size / 1024**3:8.2f} GB  {folder}")
```

## Tool 1: servers without an owner

Every server should have the tag `owner`. Which ones do not?

```python file=no_owner.py
"""List running servers in all Regions that have no 'owner' tag."""
import boto3


def servers_without_tag(tag: str = "owner"):
    regions = boto3.client("ec2", region_name="us-east-1").describe_regions()["Regions"]
    for region in (r["RegionName"] for r in regions):
        ec2 = boto3.client("ec2", region_name=region)
        pages = ec2.get_paginator("describe_instances").paginate(
            Filters=[{"Name": "instance-state-name", "Values": ["running"]}]
        )
        for page in pages:
            for group in page["Reservations"]:
                for server in group["Instances"]:
                    tags = {t["Key"]: t["Value"] for t in server.get("Tags", [])}
                    if tag not in tags:
                        yield region, server["InstanceId"], server["InstanceType"], tags.get("Name", "-")


if __name__ == "__main__":
    for row in servers_without_tag():
        print("  ".join(row))
```

## Tool 2: forgotten disks

Disks that no server uses still cost $0.08 per GB each month:

```python file=lost_disks.py
"""Find EBS volumes that no server uses, and what they cost."""
import boto3

PRICE = {"gp3": 0.08, "gp2": 0.10, "io1": 0.125, "io2": 0.125, "st1": 0.045, "sc1": 0.015}


def lost_disks(region: str):
    ec2 = boto3.client("ec2", region_name=region)
    pages = ec2.get_paginator("describe_volumes").paginate(
        Filters=[{"Name": "status", "Values": ["available"]}]
    )
    for page in pages:
        for disk in page["Volumes"]:
            cost = disk["Size"] * PRICE.get(disk["VolumeType"], 0.10)
            yield disk["VolumeId"], disk["Size"], disk["CreateTime"].date(), cost


if __name__ == "__main__":
    total = 0.0
    for volume, size, created, cost in lost_disks("us-east-1"):
        print(f"{volume}  {size:5} GB  since {created}  ${cost:.2f} a month")
        total += cost
    print(f"Together: ${total:.2f} a month")
```

> [!key] First only look, then act
> The first version of a tool should **only print**. Let it run for a week. When you trust it, add an option `--delete`, and never make deleting the default.

## Tool 3: a safe delete with a dry run

```python file=clean_snapshots.py
"""Delete own snapshots older than N days. Without --delete it only prints."""
import argparse
from datetime import datetime, timedelta, timezone

import boto3
from botocore.exceptions import ClientError


def old_snapshots(ec2, days: int):
    limit = datetime.now(timezone.utc) - timedelta(days=days)
    for page in ec2.get_paginator("describe_snapshots").paginate(OwnerIds=["self"]):
        for snap in page["Snapshots"]:
            keep = any(t["Key"] == "keep" for t in snap.get("Tags", []))
            if snap["StartTime"] < limit and not keep:
                yield snap


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--days", type=int, default=90)
    parser.add_argument("--region", default="us-east-1")
    parser.add_argument("--delete", action="store_true", help="really delete")
    args = parser.parse_args()

    ec2 = boto3.client("ec2", region_name=args.region)
    for snap in old_snapshots(ec2, args.days):
        name = f"{snap['SnapshotId']} from {snap['StartTime'].date()}, {snap['VolumeSize']} GB"
        if not args.delete:
            print("would delete", name)
            continue
        try:
            ec2.delete_snapshot(SnapshotId=snap["SnapshotId"])
            print("deleted", name)
        except ClientError as error:
            print("skipped", name, error.response["Error"]["Code"])


if __name__ == "__main__":
    main()
```

What is good here:

- It is safe by default. You must write `--delete`.
- A snapshot with the tag `keep` is never touched.
- An error with one snapshot does not stop the rest. For example, a snapshot that belongs to an image cannot be deleted: `InvalidSnapshot.InUse`.

## Errors

```python file=errors.py
import boto3
from botocore.exceptions import ClientError

s3 = boto3.client("s3")

try:
    s3.head_bucket(Bucket="my-bucket-name")
except ClientError as error:
    code = error.response["Error"]["Code"]
    if code == "404":
        print("The bucket does not exist")
    elif code == "403":
        print("It exists, but you may not see it")
    else:
        raise
```

Look at the **code**, not at the text. The text can change.

## Test without AWS

The library **moto** plays AWS on your computer. Your tests are fast and free, and they cannot delete anything real:

```python file=test_lost_disks.py
import boto3
from moto import mock_aws

from lost_disks import lost_disks


@mock_aws
def test_finds_unused_disk():
    ec2 = boto3.client("ec2", region_name="us-east-1")
    ec2.create_volume(AvailabilityZone="us-east-1a", Size=100, VolumeType="gp3")

    found = list(lost_disks("us-east-1"))

    assert len(found) == 1
    assert found[0][3] == 8.0
```

```bash
pip install pytest "moto[ec2]"
AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test pytest -q
```

## Let it run by itself

A good tool can run every Monday in Lambda, and send the result to Slack or email. Change `main()` into a `handler(event, context)`, and start it with [EventBridge Scheduler](#/ch/sns-eventbridge). [Project 4](#/ch/project-cost-guard) does exactly this.

> [!cost] Calls cost almost nothing, with one exception
> Most `describe` and `list` calls are free. S3 list calls cost $0.005 per 1,000. The **Cost Explorer** API costs **$0.01 for each request**. A script that asks every minute costs $432 a month!

> [!exercise] Write your own tool
> List all Elastic IP addresses that are not connected to anything. They cost $3.65 a month each. Use `describe_addresses()`. An address without an `AssociationId` is free to go. This call has no pages.
>
> **One good answer:**
>
> ```python
> import boto3
>
> ec2 = boto3.client("ec2")
> free = [a for a in ec2.describe_addresses()["Addresses"] if "AssociationId" not in a]
> for address in free:
>     print(address["PublicIp"], address["AllocationId"])
> print(f"{len(free)} addresses, ${len(free) * 3.65:.2f} a month")
> ```
>
> Ask before you delete. Somebody may have written this address into the firewall of a customer. Tags help: who made it, and for what?

## Summary

- `boto3.client("service")` gives you everything that the console can do.
- Use a paginator for lists, or your report is wrong.
- First only print. Delete only with an extra option.
- Look at the error code. Test with moto.

```quiz
Q: Your script says that a bucket has 1,000 files, but there are 50,000. Why?
A: You read only the first page. Use a paginator.
Q: Where do you put the access key in a boto3 script?
A: Nowhere. boto3 finds the login from aws login, environment variables or the role.
Q: Why should a cleaning script only print by default?
A: A mistake in the filter could delete important things. You look first, and then you delete on purpose.
```
