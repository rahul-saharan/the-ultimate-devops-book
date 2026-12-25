# Who Protects What?

Security in AWS is a shared job. AWS does one half, and you do the other half. Most cloud security problems happen because someone thought AWS was doing **their** half.

## Think about renting a flat

The building owner is responsible for strong walls, the main gate and safe wiring. You are responsible for locking your own door and for who gets a key.

If you leave your door open and someone steals your TV, it is not the owner's fault. AWS works the same way.

```mermaid
flowchart TB
    subgraph you[You: security IN the cloud]
        Y1[Your data]:::hl
        Y2[Users and passwords]:::hl
        Y3[Firewall rules]:::hl
        Y4[Updates on your EC2 servers]:::hl
    end
    subgraph aws[AWS: security OF the cloud]
        A1[Buildings and guards]
        A2[Hardware and disks]
        A3[Main network]
        A4[The software that runs AWS services]
    end
    you --- aws
```

## It changes with the service

The more AWS manages, the less you have to do.

| Job | EC2 (server) | RDS (database) | S3 or Lambda |
|---|---|---|---|
| Building, power, hardware | AWS | AWS | AWS |
| Operating system updates | **You** | AWS | AWS |
| Database or runtime updates | **You** | AWS, at a time you choose | AWS |
| Network rules | **You** | **You** | **You**, where it applies |
| Who can access | **You** | **You** | **You** |
| Your data and backups | **You** | **You** set them, AWS runs them | **You** |

Look at the last three rows. **Access and data are always your job**, with every service.

> [!key] Two jobs that are always yours
> 1. Decide **who** can access what.
> 2. Protect **your data**: keep it private, encrypt it, and back it up.

## Five real examples

| What happened | Whose job was it? |
|---|---|
| A disk in the data center broke | AWS. You do not even notice. |
| A private S3 bucket was made public by mistake | Yours |
| An access key was put on GitHub | Yours |
| An EC2 server was hacked through old software | Yours |
| A person walked into the data center | AWS |

## Cost is your job too

AWS will happily run anything you ask for. It does not know that you forgot a test server. Watching your spending is **always** your responsibility. AWS gives you tools, but you must turn them on. See [Budgets, Alerts and Spend Limits](#/ch/budgets-alerts).

## Your first five security habits

1. Turn on MFA for every person.
2. Give each person only the access they need.
3. Never write passwords or keys in code.
4. Keep S3 buckets and databases private.
5. Install updates on your EC2 servers, or use services where AWS does it for you.

> [!exercise] Whose job is it?
> Say for each: AWS or you?
>
> 1. A disk in the data center breaks.
> 2. Your admin uses the password `Shop2026`.
> 3. PostgreSQL on RDS needs a security update.
> 4. PostgreSQL that you installed on EC2 needs a security update.
> 5. Somebody deletes the production table by mistake.
>
> **Answers:** 1. AWS. 2. You. 3. AWS installs it, but **you** choose the time window, and you must allow the update. 4. You. 5. You. AWS does exactly what your login says. That is why backups and small permissions are your job, also with managed services.

## Summary

- AWS protects the cloud itself. You protect what you put in it.
- Access and data are always your responsibility.
- Managed services move work from you to AWS.

```quiz
Q: Who installs Linux security updates on your EC2 server?
A: You do. AWS looks after the hardware, not the operating system inside your server.
Q: Who installs operating system updates for an RDS database?
A: AWS does. You choose the time window for them.
Q: A bucket became public because of a wrong setting. Is that AWS's fault?
A: No. Who can access your data is always your responsibility.
```
