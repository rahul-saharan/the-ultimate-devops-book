# Project 5: A Photo Machine That Works by Itself

A user uploads a photo of 8 MB from the phone. A few seconds later, a small and a medium version are ready for your website. Nobody waits, no server runs, and if 10,000 photos come at once, nothing breaks.

| | |
|---|---|
| **Time** | 45 minutes |
| **Cost** | About $0 for practice. About **$2 for 10,000 photos**. |
| **You learn** | S3 events, SQS, a dead-letter queue, Lambda with a library, safe retries |

```arch
title: From one large photo to two small ones
size: 6.2x3
node: u "You|upload a photo" 0,0.15 user:blue
node: a "Photos in|first bucket" 1.6,0.15 s3
node: q "Queue|orders the work" 3.3,0.15 sqs
node: l "Lambda|makes them small" 5,0.15 lambda
node: d "Dead-letter queue|after 3 tries" 3.3,1.75 r_queue
node: o "Photos out|second bucket" 5,1.75 s3
edge: u > a
edge: a > q "event"
edge: q > l "max 5 at once"
edge: l > o
edge: q > d "broken" bad
step: u > a | You put `cat.jpg` into the first bucket.
step: a > q | S3 writes a message: "There is a new file `cat.jpg`."
step: q > l | Lambda takes up to 5 messages, and reads the photos.
step: l > o | It writes `small/cat.webp` and `medium/cat.webp` into the **second** bucket.
step: q > d | A broken file fails three times. Then it moves to the side, and the others go on.
```

> [!warning] Two buckets, never one
> If Lambda writes into the **same** bucket that starts it, each new file starts it again, for ever. This loop has cost people thousands of dollars in one night. AWS stops some of these loops today, but do not trust in it. Use two buckets.

## Step 1: the code

```text
photos/
  template.yaml
  src/
    app.py
    requirements.txt
```

```text file=photos/src/requirements.txt
pillow>=12,<13
```

```python file=photos/src/app.py
"""Make small versions of new photos."""
import io
import json
import os
import urllib.parse

import boto3
from PIL import Image, ImageOps

s3 = boto3.client("s3")
SIZES = {"small": 200, "medium": 800}
Image.MAX_IMAGE_PIXELS = 50_000_000  # protects against giant "bomb" images


def shrink(data: bytes, size: int) -> bytes:
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    image = image.convert("RGB")
    image.thumbnail((size, size))
    out = io.BytesIO()
    image.save(out, "WEBP", quality=80)
    return out.getvalue()


def work_on(bucket: str, key: str) -> None:
    data = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
    name = os.path.splitext(key)[0]
    for folder, size in SIZES.items():
        s3.put_object(
            Bucket=os.environ["OUT_BUCKET"],
            Key=f"{folder}/{name}.webp",
            Body=shrink(data, size),
            ContentType="image/webp",
            CacheControl="public, max-age=31536000",
        )
    print(json.dumps({"msg": "done", "key": key, "bytes": len(data)}))


def handler(event, context):
    failed = []
    for message in event["Records"]:
        try:
            for record in json.loads(message["body"]).get("Records", []):
                work_on(
                    record["s3"]["bucket"]["name"],
                    urllib.parse.unquote_plus(record["s3"]["object"]["key"]),
                )
        except Exception as error:
            print(json.dumps({"msg": "failed", "id": message["messageId"], "error": str(error)}))
            failed.append({"itemIdentifier": message["messageId"]})
    return {"batchItemFailures": failed}
```

Four things that beginners forget:

| Line | Why |
|---|---|
| `unquote_plus` | S3 sends `my cat.jpg` as `my+cat.jpg`. Without this line, you get "NoSuchKey". |
| `exif_transpose` | Phones save photos lying down, with a note "please turn". Without it, people lie on their side. |
| `batchItemFailures` | One bad photo of five fails. Only **this one** is tried again. |
| `.get("Records", [])` | When you connect the bucket, S3 sends one test message without records |

If the same message comes two times, we write the same files again. The result is the same. So this function is **idempotent**, and we need no extra work.

## Step 2: the template

```yaml file=photos/template.yaml
AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Description: Photo machine - S3, SQS, Lambda

Resources:
  PhotosIn:
    Type: AWS::S3::Bucket
    DependsOn: QueuePolicy
    Properties:
      NotificationConfiguration:
        QueueConfigurations:
          - Event: s3:ObjectCreated:*
            Queue: !GetAtt Queue.Arn
      LifecycleConfiguration:
        Rules:
          - Id: delete-originals
            Status: Enabled
            ExpirationInDays: 30
            AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 }

  PhotosOut:
    Type: AWS::S3::Bucket

  Queue:
    Type: AWS::SQS::Queue
    Properties:
      VisibilityTimeout: 180
      RedrivePolicy:
        deadLetterTargetArn: !GetAtt DeadQueue.Arn
        maxReceiveCount: 3

  DeadQueue:
    Type: AWS::SQS::Queue
    Properties:
      MessageRetentionPeriod: 1209600

  QueuePolicy:
    Type: AWS::SQS::QueuePolicy
    Properties:
      Queues: [!Ref Queue]
      PolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: s3.amazonaws.com }
            Action: sqs:SendMessage
            Resource: !GetAtt Queue.Arn
            Condition:
              StringEquals: { "aws:SourceAccount": !Ref AWS::AccountId }

  Shrink:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: src/
      Handler: app.handler
      Runtime: python3.14
      Architectures: [arm64]
      MemorySize: 1024
      Timeout: 30
      LoggingConfig: { LogFormat: JSON }
      Environment:
        Variables: { OUT_BUCKET: !Ref PhotosOut }
      Policies:
        - Statement:
            - Effect: Allow
              Action: s3:GetObject
              Resource: !Sub ${PhotosIn.Arn}/*
            - Effect: Allow
              Action: s3:PutObject
              Resource: !Sub ${PhotosOut.Arn}/*
      Events:
        Photos:
          Type: SQS
          Properties:
            Queue: !GetAtt Queue.Arn
            BatchSize: 5
            FunctionResponseTypes: [ReportBatchItemFailures]
            ScalingConfig: { MaximumConcurrency: 5 }

  Logs:
    Type: AWS::Logs::LogGroup
    DeletionPolicy: Delete
    Properties:
      LogGroupName: !Sub /aws/lambda/${Shrink}
      RetentionInDays: 14

  SomethingIsBroken:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmDescription: At least one photo could not be made small
      Namespace: AWS/SQS
      MetricName: ApproximateNumberOfMessagesVisible
      Dimensions: [{ Name: QueueName, Value: !GetAtt DeadQueue.QueueName }]
      Statistic: Maximum
      Period: 300
      EvaluationPeriods: 1
      Threshold: 0
      ComparisonOperator: GreaterThanThreshold

Outputs:
  In: { Value: !Ref PhotosIn }
  Out: { Value: !Ref PhotosOut }
  Dead: { Value: !Ref DeadQueue }
```

> [!deep] Why these numbers?
> - **VisibilityTimeout 180** = 6 × the timeout of the function (30 seconds). AWS recommends this. Otherwise the same photo is given to two functions.
> - **Memory 1024 MB:** more memory also means more CPU. The function is faster, and often not more expensive.
> - **MaximumConcurrency 5:** with 10,000 photos, only 5 functions work at once. Your bill and your account limits stay safe.

## Step 3: put it online

```bash
cd photos
sam build --use-container
sam deploy --guided --stack-name photos
```

`--use-container` builds in a container that looks like Lambda. This matters, because Pillow contains compiled code for one kind of computer.

Say yes to all questions. At the end you see the names of the buckets.

## Step 4: try it

```bash
IN=$(aws cloudformation describe-stacks --stack-name photos \
  --query "Stacks[0].Outputs[?OutputKey=='In'].OutputValue" --output text)
OUT=$(aws cloudformation describe-stacks --stack-name photos \
  --query "Stacks[0].Outputs[?OutputKey=='Out'].OutputValue" --output text)

aws s3 cp "my cat.jpg" "s3://$IN/pets/my cat.jpg"
sleep 10
aws s3 ls "s3://$OUT" --recursive --human-readable
```

```output
2026-12-22 10:21:07   41.3 KiB medium/pets/my cat.webp
2026-12-22 10:21:07    4.6 KiB small/pets/my cat.webp
```

8 MB became 41 KB. Your website is now much faster, and your transfer bill is much smaller.

## Step 5: break it

Upload something that is not a photo:

```bash
echo "I am not a photo" > fake.jpg
aws s3 cp fake.jpg "s3://$IN/fake.jpg"
aws logs tail /aws/lambda/$(aws cloudformation describe-stack-resource \
  --stack-name photos --logical-resource-id Shrink \
  --query StackResourceDetail.PhysicalResourceId --output text) --since 15m
```

You see `failed` three times, each about 3 minutes after the last. Then the message is in the dead-letter queue, and the alarm becomes red. All other photos work normally.

Look at it in the console:

```screen
path: Amazon SQS > Queues > photos-DeadQueue-abc > Send and receive messages
title: Look into the dead-letter queue
panel: Receive messages
info: Messages available = 1
bar: Messages || Poll for messages {1} | Start DLQ redrive {2} | -Delete {3}
table: ID | Receive count | Body
row: *7f3a-91bc | 4 | {"Records":[{"s3":{"object":{"key":"fake.jpg"}}}]} {4}
---
1. **Poll for messages.** Shows the messages. The queue is never "a list". You must ask for them.
2. [+] **Start DLQ redrive.** You repaired the bug? This sends all messages back to the first queue, to try again.
3. [!] **Delete.** The message is gone for ever.
4. **Body.** Click it. Here you see which file is broken.
```

## From practice to real

- [ ] The browser uploads directly to S3 with a **presigned URL**. Then the 8 MB do not go through your API. See [S3 security](#/ch/s3-security).
- [ ] CloudFront in front of the second bucket
- [ ] The alarm sends an email with SNS
- [ ] Allow only `image/*`, and limit the size in the presigned upload
- [ ] For photos over 50 megapixels, more memory

## What does it cost?

For 10,000 photos of 8 MB, one second each:

| Part | Cost |
|---|---|
| Lambda: 10,000 × 1 s × 1 GB, Arm | $0.13 |
| S3: 30,000 writes, 10,000 reads | $0.15 |
| S3: 80 GB for 30 days | $1.84 |
| SQS | $0.00 |

The most expensive part is keeping the big originals. If you delete them after 3 days instead of 30, this costs $0.18. **Lifecycle rules are the real saving.**

## Clean up

A bucket must be empty before you can delete it:

```bash
aws s3 rm "s3://$IN" --recursive
aws s3 rm "s3://$OUT" --recursive
sam delete --stack-name photos
```

> [!exercise] Make it better
> 1. Add a third size, `large`, with 1,600 pixels.
> 2. Write the width and height of each photo into a DynamoDB table.
> 3. Ask Amazon Rekognition what is in the photo, and save the words too.
> 4. Send yourself an email when the alarm is red.
>
> **Hints:** 1. One more line in the list of sizes, and more memory if the Lambda gets slow. 2. The key is the name of the photo. The role needs `dynamodb:PutItem`, only for this table. 3. `detect_labels` with `MaxLabels=5`. The role needs `rekognition:DetectLabels`. It costs about $0.001 for each photo. 4. An SNS topic with your email address. Do not forget to press the link in the confirmation email.

## Summary

- S3 event, queue, Lambda: the user never waits.
- The queue protects you from many photos at once, and tries again.
- One broken photo goes to the dead-letter queue, and the others go on.
- Two buckets. Never write into the bucket that starts the function.

```quiz
Q: Why is there a queue between S3 and Lambda?
A: It keeps the work safe, tries again, limits how many run at once, and moves broken messages to the side.
Q: What happens if the function writes into the same bucket?
A: An endless loop. Each new file starts the function again.
Q: One photo of five is broken. How do you retry only this one?
A: Return its ID in batchItemFailures, and turn on ReportBatchItemFailures.
```
