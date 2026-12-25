# Deploy Strategies: New Versions Without Fear

A new version is ready. How do you give it to the users? All at once? Slowly? And if it is bad, how fast can you go back? This chapter shows the four ways, and how to choose.

## Two words first

- **Deploy:** the new code runs on the servers.
- **Release:** the users see the new feature.

These can be **two different moments**. Remember this. It is the secret of calm teams.

## 1. All at once

Stop the old version, start the new one. There is a short pause, and when it is bad, everybody has a problem.

Good for: a test environment, a small internal tool.

## 2. Rolling

Replace a few copies at a time.

```arch
title: Rolling: a few copies at a time
size: 6.2x1.25
group: "Start" 0,0 2x1.25 soft
group: "In the middle" 2.1,0 2x1.25 soft
group: "End" 4.2,0 2x1.25 soft
node: a1 "v1" 0,0.22 container
node: a2 "v1" 1,0.22 container
node: b1 "v2" 2.1,0.22 container:green
node: b2 "v1" 3.1,0.22 container
node: c1 "v2" 4.2,0.22 container:green
node: c2 "v2" 5.2,0.22 container:green
```

- **Good:** no pause, no extra servers, simple. It is the normal way in ECS and Kubernetes.
- **Not so good:** for some minutes, **both versions run at the same time**. Going back takes as long as going forward.

> [!key] Both versions at the same time
> In a rolling, blue/green or canary deploy, old and new code use the same database. So each version must work with the database of its neighbor. Add columns first, delete them much later. Read [Database changes](#/ch/cicd).

## 3. Blue/green

Two complete environments. **Blue** has the users. You put the new version on **green** and test it. Then you move the switch.

```arch
title: Blue/green: one switch
size: 5.8x3
node: u "Users" 0,0.95 users
node: lb "Load balancer|the switch" 1.7,0.95 elb
node: b "Blue: v1|still running" 3.9,0.1 containers:blue
node: g "Green: v2|tested" 3.9,1.8 containers:green
edge: u > lb
edge: lb > b "before" dashed tl
edge: lb > g "after" ok bl
step: lb > b | All users are on **blue**. Green starts, and only your tests go there.
step: lb > g | Green is good. The switch moves, and all users are on **green** within seconds.
step: b | Blue keeps running for a while, for example 30 minutes. A problem? Move the switch back. That takes seconds.
```

- **Good:** you test the real thing before users see it. Going back takes seconds.
- **Not so good:** for a short time you pay for two environments. All users get the change at the same moment.

## 4. Canary

Miners once took a small bird, a canary, into the mine. If the bird became sick, the people left. Here a **small part of the users** is the bird.

```arch
title: Canary: 5% first
size: 6x3
node: u "Users" 0,0.95 users
node: lb "Load balancer" 1.7,0.95 elb
node: b "v1" 3.9,0.1 containers:blue
node: g "v2" 3.9,1.8 containers:green
node: m "Alarm|errors, speed" 5,0.95 bell:red
edge: u > lb
edge: lb > b "95%" tl
edge: lb > g "5%" hl bl
edge: g > m rb
step: lb > g | 5% of the users get the new version. You compare errors and speed with the old one.
step: g > m | More errors? The alarm sends everybody back to v1. Only 5% had a problem, for a few minutes.
step: lb > b | All good? 25%, 50%, 100%.
```

- **Good:** real users, small damage.
- **Not so good:** you need enough traffic to see something. With 100 visitors a day, 5% are 5 people. That tells you nothing.

## Compare

| | All at once | Rolling | Blue/green | Canary |
|---|---|---|---|---|
| Pause | Yes | No | No | No |
| How many users see a bug? | All | Some to all | All, for a short time | Few |
| Time to go back | Minutes | Minutes | **Seconds** | **Seconds** |
| Extra cost | None | Almost none | Double for some minutes | Small |
| Needs good alarms | No | Yes | Yes | **Yes** |

## In ECS

ECS can do rolling, blue/green, linear and canary by itself:

```screen
path: Amazon ECS > Clusters > shop-prod > Services > shop-api > Update
title: Choose how a service is deployed
panel: Deployment options
select: Deployment controller type = ECS
select: Deployment strategy = Canary {1}
input: Canary traffic (%) = 10 {2}
input: Canary bake time (minutes) = 10 {3}
input: Deployment bake time (minutes) = 30 {4}
panel: Deployment failure detection
check: *Use the Amazon ECS deployment circuit breaker {5} | *Use CloudWatch alarm(s) {6}
select: CloudWatch alarm name = shop-api-5xx
check: *Rollback on failures {7}
buttons: Cancel | !Update {8}
---
1. **Strategy.** Rolling update, blue/green, linear (the same step again and again) or canary (a small step, then all).
2. **Canary traffic.** How many of the requests go to the new version first.
3. **Canary bake time.** How long you watch before everybody moves.
4. [$] **Deployment bake time.** The old version stays ready for this time after the change. You can go back in seconds. You pay for both.
5. [+] **Circuit breaker.** Stops when the new containers do not become healthy. Always turn this on.
6. [+] **Alarm.** Stops when real users get errors.
7. [+] **Rollback.** Go back to the old version without asking you.
8. [!] **Update.** The deploy starts now.
```

Blue/green, linear and canary need a load balancer, or Service Connect, in front.

## In Lambda and Kubernetes

- **Lambda:** an alias shares the traffic between two versions. AWS SAM can do it with one line: `DeploymentPreference: { Type: Canary10Percent5Minutes }`.
- **Kubernetes:** rolling is built in. For canary, use weights in the [Gateway API](#/ch/k8s-network-storage), or the tool **Argo Rollouts**.

## Feature flags: deploy without release

A **feature flag** is an `if` in your code, with a switch outside:

```python file=flags.py
import json
import os
import time
import zlib

import boto3

_ssm = boto3.client("ssm")
_cache = {"until": 0.0, "flags": {}}


def flags() -> dict:
    """Read the flags from Parameter Store, at most once a minute."""
    if time.time() > _cache["until"]:
        name = os.environ.get("FLAGS_NAME", "/shop/prod/flags")
        _cache["flags"] = json.loads(_ssm.get_parameter(Name=name)["Parameter"]["Value"])
        _cache["until"] = time.time() + 60
    return _cache["flags"]


def is_on(flag: str, user_id: str) -> bool:
    """A flag can be on for a percentage of the users. The same user always gets the same answer."""
    percent = flags().get(flag, 0)
    return zlib.crc32(f"{flag}:{user_id}".encode()) % 100 < percent
```

The parameter contains `{"new-checkout": 10}`. Now 10% of the users see the new checkout. Something is wrong? Change it to `0`. After one minute it is off, **without a deploy**.

Good products for this are LaunchDarkly, Unleash, and **AWS AppConfig**.

> [!mistake] Flags that live for ever
> After a year you have 80 flags, and nobody knows which are used. Write a date next to each flag. When a feature is on for everybody for two weeks, delete the flag and the old code.

## How to go back

| What changed | How to go back | Time |
|---|---|---|
| Feature behind a flag | Turn the flag off | 1 minute |
| Blue/green | Move the switch | Seconds |
| Rolling | Deploy the last image again | Minutes |
| Settings in Terraform | `git revert`, then the pipeline | 10 minutes |
| Database: new column | Nothing to do. The old code ignores it. | - |
| Database: deleted column | **You cannot.** Restore a backup. | Hours |

> [!tip] Practice it
> Once a month, go back to the last version on purpose in the test environment. Measure the time. On a bad day, you do not want to do it for the first time.

> [!exercise] Which way?
> 1. An internal tool for ten people
> 2. The payment page of a shop with 50,000 visitors a day
> 3. A website of a small company with 300 visitors a day
> 4. A new design, and marketing wants to show it on Friday at 10:00
>
> **Answers:** 1. All at once or rolling. 2. Canary with alarms. 3. Rolling, or blue/green. Canary makes no sense with little traffic. 4. Deploy early with a flag that is off, and turn it on at 10:00.

## Summary

- Deploy and release are two different things. Feature flags separate them.
- Rolling is simple. Blue/green goes back in seconds. Canary hurts only a few users.
- For some time, two versions run together, so the database must fit both.
- Turn on automatic rollback, and practice going back.

```quiz
Q: What is the difference between blue/green and canary?
A: Blue/green moves all users at once with one switch. Canary moves a small part first and watches it.
Q: Your site has 80 visitors a day. Is canary a good idea?
A: No. 5% are 4 people. You will not see a problem in the numbers. Use rolling or blue/green.
Q: How can you turn off a broken feature in one minute without a deploy?
A: With a feature flag.
```
