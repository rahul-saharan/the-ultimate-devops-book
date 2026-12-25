# Cognito: Login for Your App

Your app needs users, passwords, "Forgot password?" emails, and "Sign in with Google". You **can** build this yourself, but it is easy to make dangerous mistakes. **Amazon Cognito** does it for you.

> [!jargon] IAM is not for your customers
> **IAM** is for people and programs that work with **your AWS account**. **Cognito** is for the **users of your app**. Never create an IAM user for a customer.

## Two parts with similar names

| | **User pool** | **Identity pool** |
|---|---|---|
| Question | **Who are you?** | **What in AWS can you touch?** |
| Gives | A login page and tokens | Temporary AWS keys |
| Do I need it? | **Almost always this one** | Only if the app talks directly to S3 or other AWS services |

Most people need only a **user pool**.

## How login works

```mermaid
sequenceDiagram
    participant U as User
    participant C as Cognito
    participant A as Your API
    U->>C: Email and password
    C-->>U: Tokens (proof of login)
    U->>A: Request with the token
    A->>A: Is the token real and not expired?
    A-->>U: The data
```

A **token** is like the band on your wrist at a festival. You show your ticket once at the gate. After that, people only look at the band.

You get three tokens:

| Token | Use | Lives |
|---|---|---|
| **ID token** | Who the user is: name, email | 1 hour |
| **Access token** | Send this one to your API | 1 hour |
| **Refresh token** | Get new tokens without a new login | 30 days |

(You can change these times.)

## Create a user pool

In the console: **Cognito**, then **Create user pool**. Choose the type of app, choose **email** for sign-in, and add your return address, such as `http://localhost:3000`. Cognito gives you a ready login page.

With commands:

```bash
aws cognito-idp create-user-pool --pool-name shop-users \
  --username-attributes email --auto-verified-attributes email \
  --policies '{"PasswordPolicy":{"MinimumLength":12,"RequireLowercase":true,"RequireNumbers":true}}'

aws cognito-idp create-user-pool-client \
  --user-pool-id us-east-1_EXAMPLE --client-name web \
  --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_REFRESH_TOKEN_AUTH
```

## Protect an API with one setting

API Gateway can check the token for you. Your Lambda function runs only for logged-in users.

```bash
aws apigatewayv2 create-authorizer --api-id a1b2c3d4 \
  --authorizer-type JWT --name cognito \
  --identity-source '$request.header.Authorization' \
  --jwt-configuration Audience=YOUR_CLIENT_ID,Issuer=https://cognito-idp.us-east-1.amazonaws.com/us-east-1_EXAMPLE
```

In the function, you read who it is:

```python file=who.py
def handler(event, context):
    claims = event["requestContext"]["authorizer"]["jwt"]["claims"]
    user_id = claims["sub"]          # a stable ID for this user
    return {"statusCode": 200, "body": f"Hello, user {user_id}"}
```

Use `sub` as the user ID in your database. An email can change, but `sub` never changes.

> [!mistake] Trusting the user ID from the request
> Never read the user from the address or the body, like `/orders?user=17`. Anyone can write 18. Always take it from the **checked token**.

## Good settings

- **MFA:** make it optional for normal users and required for admins. Use an app or a passkey. SMS costs money and is less safe.
- **Passkeys:** users log in with a fingerprint or face, with no password.
- **Social login:** Google, Apple, Facebook and Amazon.
- **Groups:** for example `admin` and `customer`. The group name is inside the token.
- **Email:** Cognito's own email sender has a small daily limit. For a real app, connect **Amazon SES**.

## What does it cost?

Cognito counts **monthly active users** (MAU): people who did something this month. Users who do not log in are free.

- The first **10,000** active users a month are free (Lite and Essentials plans, for direct and social login).
- Login through a company system (SAML or OIDC): only the first **50** are free.
- The **Plus** plan has extra security and no free amount.

> [!cost] Text messages cost extra
> SMS codes are charged for each message, and the price depends on the country. Bots can use a sign-up form to send thousands of messages. This is called **SMS pumping**. Use an app or email codes, or put WAF in front.

## When not to use Cognito

- An internal tool for employees: use **IAM Identity Center**.
- You already use another login service that works well.
- You need very special login pages. Cognito can be limited here.

> [!warning] Think before you start
> You cannot export the **passwords** of your users. If you move to another system later, users must set a new password, or you must move them slowly. Some settings of a pool cannot be changed later, such as how users sign in.

## Clean up

```bash
aws cognito-idp delete-user-pool --user-pool-id us-east-1_EXAMPLE
```

> [!exercise] Login questions
> 1. The login works, but the API says 401. The browser sends the **ID token**. What is wrong?
> 2. A user changes the email address. In your database, the email is the key. What happens to the orders?
> 3. A shop has 8,000 active users a month. What does Cognito cost?
> 4. A company customer wants to log in with its own Microsoft accounts. Is this possible?
>
> **Answers:** 1. An API should get the **access token**. 2. They are lost, because the key does not fit any more. Save the value `sub`. It never changes. 3. Nothing. The first 10,000 are free. Codes by SMS cost extra, so offer an authenticator app or a passkey. 4. Yes, with SAML or OIDC as an external provider. Those users have their own price. How this works inside is in [Login for Your Apps](#/ch/login-sso).

## Summary

- Cognito gives your app sign-up, login, password reset and social login.
- A user pool answers "who are you". An identity pool gives AWS access.
- API Gateway can check the token for you.
- 10,000 active users a month are free. SMS is not.

```quiz
Q: Should each customer of your shop get an IAM user?
A: No. IAM is for people who work with your AWS account. Use Cognito for app users.
Q: Which token do you send to your API?
A: The access token.
Q: Which value should you save as the user ID?
A: The sub claim, because it never changes.
```
