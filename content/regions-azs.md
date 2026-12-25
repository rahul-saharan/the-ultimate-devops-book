# Regions, Availability Zones and Edge

"The cloud" is real buildings in real cities. When you create something in AWS, you choose where it lives. This choice changes speed, price and safety.

## Region

A **Region** is a place in the world where AWS has a group of data centers. Each has a name and a code:

| Name | Code |
|---|---|
| US East (N. Virginia) | `us-east-1` |
| US West (Oregon) | `us-west-2` |
| Europe (Ireland) | `eu-west-1` |
| Asia Pacific (Mumbai) | `ap-south-1` |
| Asia Pacific (Singapore) | `ap-southeast-1` |

In December 2026, AWS says it has 40 Regions and 127 Availability Zones, with more planned.

Regions are separate from each other. If you create a server in Mumbai, you will **not** see it when the console shows Virginia.

> [!mistake] "My server disappeared!"
> It did not. You are probably looking at another Region. Check the Region name at the top right of the console. This also causes surprise bills: people clean up one Region and forget a server running in another.

## Availability Zone

An **Availability Zone** (AZ) is one or more data centers inside a Region, with its own power and network. AZs in one Region are far enough apart that one fire or flood should not hit two of them. They are close enough that data moves between them very fast.

AZ names add a letter to the Region code: `us-east-1a`, `us-east-1b`, `us-east-1c`.

```arch
title: One Region with two Availability Zones
size: 5.8x3.3
group: "Region: ap-south-1 (Mumbai)" 1.2,0 4.6x3.3 region
group: "Zone a" 2.6,0.35 3.05x1.4 az
group: "Zone b" 2.6,1.8 3.05x1.4 az
node: u "Users" 0,1.15 users
node: lb "Load balancer" 1.45,1.15 elb
node: s1 "Server 1" 2.95,0.55 ec2
node: s2 "Server 2" 2.95,2 ec2
node: d1 "Database" 4.4,0.55 rds
node: d2 "Copy" 4.4,2 rds
edge: u > lb
edge: lb > s1
edge: lb > s2
edge: s1 > d1
edge: d1 > d2 "copies" dashed
step: u > lb | Users reach one address: the **load balancer**. It works in both zones.
step: lb > s1 | It sends the request to a server in **Zone a**.
step: s1 > d1 | The server uses the main database in the same zone.
step: d1 > d2 | Every change is copied to **Zone b** at once.
step: lb > s2 | Zone a loses power? The load balancer sends everybody to **Server 2**, and the copy becomes the main database.
```

If Zone a has a problem, Server 2 in Zone b still works. This is why important apps always use **at least two AZs**.

> [!jargon] High availability
> **High availability** means your app keeps working even when one part breaks.

## Edge locations

AWS also has hundreds of small sites in many cities, called **edge locations**. They keep copies of your files near users, so pages load faster. The service that uses them is [CloudFront](#/ch/cloudfront).

Think of it like this: the Region is the factory, and the edge location is the shop near your home.

## How to choose a Region

Ask these four questions, in this order.

1. **Is there a law?** Some data must stay inside a country. If so, this decides everything.
2. **Where are your users?** Choose a Region close to them. Close means faster.
3. **What does it cost?** Prices differ between Regions. Virginia, Ohio and Oregon are usually among the cheapest.
4. **Is the service there?** New services arrive in big Regions first.

> [!tip] For learning
> Pick one Region and use it for everything. It keeps your work easy to find and easy to delete. If you use the new AWS sign-up, AWS chooses the Region for you from your country.

## Does Region change the cost?

Yes. Here is one example, for CloudFront sending data to users. The price depends on where the **users** are:

| Users in | First 10 TB, per GB |
|---|---|
| United States and Europe | $0.085 |
| India | $0.109 |

Moving data also costs money:

| Data movement | Price per GB (Virginia) |
|---|---|
| From the internet **into** AWS | Free |
| Inside the same AZ, using private IPs | Free |
| Between two AZs | $0.01 each way |
| From Virginia to most other US and European Regions | $0.02 |
| Out to the internet | $0.09, after 100 GB free per month |

You will learn to use these numbers in [Save on Network and Data Transfer](#/ch/save-network).

## Some services are global

A few services are not tied to one Region. You see the same thing everywhere: **IAM** (users and permissions), **Route 53** (domain names) and **CloudFront** (edge copies).

> [!exercise] Choose the place
> 1. A doctor's office in Germany wants to store patient data. The cheapest Region is in the USA. What do you choose?
> 2. Your customers are in India. You practice alone, with a budget of $5. Which Region for practice, and which for the real app?
> 3. You have two servers, both in `us-east-1a`. A colleague says: "We have two, so we are safe." Is it true?
> 4. A website for the whole world: do you need servers in ten Regions?
>
> **Answers:** 1. A Region in the EU, for example Frankfurt. The law comes before the price. 2. For practice, `us-east-1` is cheap and has everything. For the real app Mumbai or Hyderabad, because it is near the users. 3. No. One power problem in this zone stops both. Put one into another zone. 4. Usually not. One Region and CloudFront is enough for most websites: the pictures and files come from an edge location near the user.

## Summary

- A **Region** is a place. An **Availability Zone** is a separate data center group inside it.
- Use two or more AZs for anything important.
- Choose a Region by law, then users, then price, then available services.
- Always check which Region you are looking at.

```quiz
Q: You cannot find your EC2 server in the console. What do you check first?
A: The Region name at the top right. You may be looking at the wrong Region.
Q: Why run servers in two Availability Zones?
A: If one zone has a power or network problem, the other keeps your app online.
Q: Is it free to upload data from your laptop to AWS?
A: Yes. Data coming in from the internet is free. Data going out usually costs money.
```
