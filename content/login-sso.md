# Login for Your Apps: OAuth, OIDC, JWT and SSO

Every app needs an answer to two questions: **Who are you?** and **What may you do?** If you build this yourself, you store passwords, send reset emails, and one day you explain a leak to your users. So nobody builds it today. A special service does the login, and your app trusts it. This chapter shows how that works, step by step, with a login server on your own computer.

## Five words that everybody mixes up

| Word | In simple words |
|---|---|
| **Authentication** (AuthN) | Who are you? The passport at the airport. |
| **Authorization** (AuthZ) | What may you do? The boarding pass for one flight. |
| **OAuth 2.0** | A way to give an app **limited rights**, without giving it your password |
| **OpenID Connect** (OIDC) | A small layer on top of OAuth that also says **who you are**. This is "Log in with Google". |
| **JWT** ("jot") | A small signed text that carries this information |

And **SSO**, *single sign-on*, is the result: you log in one time in the morning, and all apps of the company know you.

> [!jargon] SAML
> An older standard for SSO, with XML. Large companies still use it a lot. The idea is the same as OIDC. If you can choose, choose OIDC.

## How "Log in" really works

The important idea: **your app never sees the password.**

```arch
title: The login, step by step
size: 6.2x3.3
node: u "Browser|Rina" 0.2,1 browser:blue
node: a "Your app|shop.example.com" 4.8,0 server:orange
node: i "Login server|has the passwords" 2.5,2.2 key:purple
node: d "API|has the data" 4.8,2.2 db:teal
edge: u > a "1. log in" tl
edge: u > i "2. password" bl
edge: a > i "3. code for token" bt
edge: a > d "4. with token"
step: u > a | Rina clicks **Log in**. The app sends her browser to the login server. It adds a secret number of its own, so that it recognizes the answer later.
step: u > i | She types her password **there**, and the code from her phone. Your app knows nothing about it. The login server sends her back with a **code** that works one time, for a short moment.
step: a > i | The app shows the code to the login server, directly from server to server. It gets the **tokens**.
step: a > d | With the access token, the app can ask an API. The API checks the token. It does not need to ask anybody.
```

This way has a long name in the documentation: **Authorization Code Flow with PKCE**. Take it always, for websites and for mobile apps. PKCE (say "pixy") makes sure that a stolen code is worthless.

## What is inside a token?

A JWT has three parts, with points between them: `header.content.signature`. The middle part is only encoded, **not encrypted**. This is the ID token from the hands-on below:

```json
{
  "iss": "http://localhost:8180/realms/shop",
  "aud": "shop-web",
  "sub": "ec94a50c-96af-46df-a51d-e9a59f6390e6",
  "name": "Rina K",
  "email": "rina@example.com",
  "iat": 1798197009,
  "exp": 1798197309
}
```

| Name | Means | You must check |
|---|---|---|
| `iss` | Who made this token (*issuer*) | Is it **my** login server? |
| `aud` | For which app (*audience*) | Is it for **me**? |
| `sub` | The fixed number of the user | Use this in your database, not the email. An email can change. |
| `exp` | The time when it ends | Is it still good? |
| signature | A seal from the login server | Was it really made there, and not changed? |

> [!key] Anybody can read a JWT, nobody can change it
> The signature protects it from changes, not from eyes. So never put a secret into a token. And never trust a token before you checked the signature.

There are two important tokens:

- The **ID token** tells **your app** who logged in.
- The **access token** opens **an API**. It is short, often 5 to 60 minutes, because you cannot take it back.

A third one, the **refresh token**, gets new access tokens without a new login. Keep it as safe as a password.

## Hands-on: your own login server

**Keycloak** is a free login server that many companies run themselves. Start it with Docker (it needs about 700 MB of memory):

```bash
docker run -d --name login -p 127.0.0.1:8180:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:26.8 start-dev
```

After about 20 seconds, open `http://localhost:8180` and log in with `admin` and `admin`. You could click everything there. With commands it is faster, and you see each part:

```bash file=setup.sh
#!/usr/bin/env bash
# Creates a realm, an app, a role and a user in the practice login server.
set -euo pipefail
k() { docker exec login /opt/keycloak/bin/kcadm.sh "$@"; }

k config credentials --server http://localhost:8080 --realm master --user admin --password admin
k create realms -s realm=shop -s enabled=true
k create clients -r shop -s clientId=shop-web -s publicClient=true \
  -s 'redirectUris=["http://localhost:3000/callback"]'
k create roles -r shop -s name=admin
k create users -r shop -s username=rina -s enabled=true -s email=rina@example.com \
  -s emailVerified=true -s firstName=Rina -s lastName=K
k set-password -r shop --username rina --new-password learn-1234
k add-roles -r shop --uusername rina --rolename admin
```

```screen
cloud: plain
path: Keycloak > shop > Clients > shop-web
title: The page of one app in a login server
menu: *Clients {1} | Realm roles {2} | Users {3} | Identity providers {4} | Authentication {5}
bar: shop-web || Action ▾ | !Save
panel: Access settings
input: Valid redirect URIs {6} = http://localhost:3000/callback
panel: Capability config
toggle: Client authentication {7} | *Standard flow {8} | Direct access grants {9}
---
1. **Clients.** In this language, a *client* is an **app**, not a person.
2. **Realm roles.** Groups of rights, for example `admin`. They are written into the token.
3. **Users.** Create people, reset a password, or end all their sessions.
4. [+] **Identity providers.** Let people log in with Google, GitHub or the directory of the company.
5. [+] **Authentication.** Here you require MFA or passkeys for everybody, for all apps at once.
6. [!] **Valid redirect URIs.** The only addresses to which a code may be sent. Write the **exact** address. With a `*`, an attacker can send the code to their own page.
7. **Client authentication.** On, if the app runs on a server and can keep a secret. Off, for code in a browser or a phone.
8. **Standard flow.** The good way with the code. Leave it on.
9. [!] **Direct access grants.** The app asks for the password itself. This is the old way. Leave it off.
```

### The app

This small app has everything: login, a page for administrators, logout. It uses no packages, so that you can see each step. **For a real app, use a tested library** such as `openid-client`.

```javascript file=login.mjs
// A small app with "Log in" through an identity provider. No packages needed.
import { createServer } from "node:http";
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";

const ISSUER = process.env.ISSUER ?? "http://localhost:8180/realms/shop";
const CLIENT = "shop-web";
const HOME = "http://localhost:3000";
const provider = await (await fetch(`${ISSUER}/.well-known/openid-configuration`)).json();

const waiting = new Map();    // people who are at the login page now
const sessions = new Map();   // people who are logged in
const random = () => randomBytes(32).toString("base64url");
const part = (text) => JSON.parse(Buffer.from(text, "base64url"));

async function checkToken(token) {
  const [head, body, signature] = token.split(".");
  const { keys } = await (await fetch(provider.jwks_uri)).json();
  const { alg, kid } = part(head);
  const key = keys.find((k) => k.kid === kid);
  if (alg !== "RS256" || !key) throw new Error("unknown key");
  const good = verify("sha256", Buffer.from(`${head}.${body}`),
    createPublicKey({ key, format: "jwk" }), Buffer.from(signature, "base64url"));
  const claims = part(body);
  if (!good) throw new Error("wrong signature");
  if (claims.iss !== ISSUER) throw new Error("wrong issuer");
  if (claims.exp * 1000 < Date.now()) throw new Error("too old");
  return claims;
}

createServer(async (req, res) => {
  const url = new URL(req.url, HOME);
  const cookie = req.headers.cookie?.match(/session=([\w-]+)/)?.[1];
  const user = sessions.get(cookie);
  const send = (status, text) => {
    res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
    res.end(text);
  };

  try {
    if (url.pathname === "/login") {
      const state = random(), verifier = random(), nonce = random();
      waiting.set(state, { verifier, nonce });
      const go = new URL(provider.authorization_endpoint);
      go.search = new URLSearchParams({
        client_id: CLIENT, response_type: "code", scope: "openid profile email",
        redirect_uri: `${HOME}/callback`, state, nonce, code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      });
      res.writeHead(302, { location: go.href });
      return res.end();
    }

    if (url.pathname === "/callback") {
      const mine = waiting.get(url.searchParams.get("state"));
      if (!mine) return send(400, "This login was not started here.");
      waiting.delete(url.searchParams.get("state"));
      const answer = await fetch(provider.token_endpoint, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code", client_id: CLIENT, code_verifier: mine.verifier,
          redirect_uri: `${HOME}/callback`, code: url.searchParams.get("code"),
        }),
      });
      if (!answer.ok) return send(401, "The code was not accepted.");
      const tokens = await answer.json();
      const id = await checkToken(tokens.id_token);
      if (id.aud !== CLIENT || id.nonce !== mine.nonce) throw new Error("not for this app");
      const access = await checkToken(tokens.access_token);
      const session = random();
      sessions.set(session, { name: id.name, roles: access.realm_access?.roles ?? [] });
      res.writeHead(302, { location: "/", "set-cookie": `session=${session}; HttpOnly; SameSite=Lax; Path=/` });
      return res.end();
    }

    if (url.pathname === "/admin") {
      if (!user) return send(401, 'Who are you? <a href="/login">Log in</a>');
      if (!user.roles.includes("admin")) return send(403, "I know you, but you may not come in.");
      return send(200, "Welcome to the back office.");
    }

    if (url.pathname === "/logout") {
      sessions.delete(cookie);
      res.writeHead(302, { location: "/" });
      return res.end();
    }
    send(200, user ? `Hello ${user.name}. <a href="/admin">Back office</a> <a href="/logout">Log out</a>`
      : 'Hello guest. <a href="/login">Log in</a>');
  } catch (error) {
    console.error(error.message);
    send(401, "Login failed.");
  }
}).listen(3000, () => console.log(`open ${HOME}`));
```

```bash
bash setup.sh
node login.mjs
```

Open `http://localhost:3000` and click **Log in**. Use `rina` and `learn-1234`. Then open the **Back office**.

Find these lines in the code. Each one stops a real attack:

| Line | Stops |
|---|---|
| `state` is random, and must come back | Somebody sends you a link that logs you in as **them** |
| `code_verifier` and `code_challenge` (PKCE) | A stolen code |
| `verify(...)` with the public key | A token that somebody wrote themselves |
| `alg !== "RS256"` | A token that says "I have no signature" |
| `iss`, `aud`, `exp`, `nonce` | Tokens from others, for others, or old ones |
| `HttpOnly` cookie | JavaScript from an attacker cannot read the session |

> [!mistake] Tokens in localStorage
> Many tutorials save the token in the `localStorage` of the browser. Every script on the page can read it, also a bad one from an advertisement. Keep tokens on the server, and give the browser only a cookie with `HttpOnly`, `Secure` and `SameSite`, as in this app.

### 401 or 403?

Give Rina no `admin` role, and try the back office:

- **401**: "I do not know who you are." Log in.
- **403**: "I know you, but you may not do this." A new login does not help.

If you know this difference, you solve half of all login tickets.

## Login for programs

A nightly job has no fingers for a password. For programs there are two ways:

- **Client credentials**: the program has its own ID and secret, and gets a token for itself. The secret must be stored somewhere. See [Secrets](#/ch/secrets-vault).
- **Workload identity**: the place where the program runs vouches for it. No secret at all. GitHub Actions does this with AWS, and Kubernetes too. It is the same OIDC as above, only with a machine in place of Rina. See [IAM roles](#/ch/iam-roles) and [Deploy to Every Cloud](#/ch/cicd-deploy).

## SSO in a company

```arch
title: One login for everything
size: 6.2x3.4
node: hr "People list|HR system" 0.1,1.1 users:grey
node: idp "Identity provider|Entra ID, Okta" 1.9,1.1 key:purple
node: aws "AWS|Identity Center" 4.7,0 identitycenter
node: gh "GitHub" 4.7,1.1 git:grey
node: gr "Grafana, Argo CD" 4.7,2.2 chart:orange
edge: hr > idp "new, gone"
edge: idp > aws rl "OIDC, SAML"
edge: idp > gh
edge: idp > gr rl
step: hr > idp | A new person starts, or somebody leaves. This is known in **one** place.
step: idp > aws | In the morning, you log in one time, with MFA. For AWS you get a role for some hours, without any fixed key.
step: idp > gh | GitHub trusts the same login.
step: idp > gr | Your own tools too. Grafana, Argo CD, Vault and GitLab all speak OIDC.
```

The big win is the **last day** of a person. You switch off one account, and all doors are closed. Without SSO, somebody has a list with 23 systems, and forgets two.

**SCIM** is the standard that creates and deletes the accounts in the apps by itself.

### Put a login in front of an app that has none

An old internal tool without any login? Do not change its code. Put a door in front: **oauth2-proxy** next to your [reverse proxy](#/ch/reverse-proxy), an AWS **load balancer** with the action *authenticate-oidc*, or **Cloudflare Access**. They ask for the login first, and only then does the request reach the app.

## Which login server?

| Choice | Good for | Cost |
|---|---|---|
| **Amazon Cognito** | Users of your app, on AWS. See [Cognito](#/ch/cognito). | Free at the start, then per user |
| **Auth0**, **Clerk**, **Firebase Auth** | A fast start, good documentation | Free at the start. Look at the price for 50,000 users first. |
| **Microsoft Entra ID**, **Okta**, **Google Workspace** | Employees of a company | Per person and month, often already there |
| **Keycloak**, **authentik**, **ZITADEL** | You want to run it yourself | Free software. You pay with a server, updates and backups. |

> [!cost] Your own login server is never free
> If it is down, **nobody** can log in anywhere. So you need two copies, a database with backups, fast updates and somebody who gets up at night. For most small teams, a service is cheaper than this work.

> [!tip] Passkeys
> A **passkey** replaces the password with a key in your phone or laptop, opened with a finger or the face. It cannot be typed into a wrong page, so phishing does not work. All login servers from this table support it. Offer it to your users.

> [!exercise] What is wrong here?
> 1. An API reads the token, takes `sub` from it, and gives back the data. It does not check the signature, "because the frontend did it already".
> 2. The redirect address is set to `https://*.example.com/*`. Why is this dangerous?
> 3. Somebody left the company this morning. Their access token is still good for 50 minutes. What can you do?
> 4. Users see 403 on a page, and support tells them to log in again. Does it help?
>
> **Answers:** 1. Anybody can write a token with the `sub` of another user and send it directly to the API. Each API must check the signature, `iss`, `aud` and `exp` itself. 2. One forgotten page or one test server under this domain is enough to catch the codes. Write exact addresses. 3. End the session in the login server, so that no new token comes. For the 50 minutes: make access tokens shorter, for example 5 to 10 minutes, or let important APIs ask the login server each time. 4. Mostly not. 403 means that the person is known but has no right. They need a role. A new login helps only if the role was given a moment ago, because the old token does not have it yet.

## Clean up

```bash
docker rm -f login
```

## Summary

- Your app never sees the password. It gets a code, and changes it into tokens.
- OAuth gives rights, OIDC says who you are, JWT is the form.
- Check signature, issuer, audience and time of each token.
- SSO closes all doors at once when somebody leaves. Programs use workload identity, not passwords.

```quiz
Q: Is the content of a JWT secret?
A: No. Everybody who has it can read it. The signature only protects it from changes.
Q: What is the difference between 401 and 403?
A: 401 means: I do not know who you are, please log in. 403 means: I know you, but you do not have the right.
Q: Why does a login need exact redirect addresses?
A: The login server sends the code to this address. If an attacker can choose it, they get the code.
```
