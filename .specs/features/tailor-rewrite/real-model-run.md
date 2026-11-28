# tailor-rewrite real-model run

**Date**: 2026-11-28
**HEAD**: 054a81d
**Model**: deepseek/deepseek-v4-flash (MODEL_TAILOR)
**Usage**: 2348 input, 2135 output tokens (cap 6000), 20.5 s
**How**: scratch script built like `scripts/verify-tailor.ts` (fake repos, real OpenRouter call, `DEFAULT_TAILOR_SYSTEM_PROMPT`), on a synthetic two-role Java/payments CV and a "Senior Backend Engineer - Payments" job description.

## Result against the Success Criteria

| Criterion | Result |
| --- | --- |
| No kept bullet matches its CV sentence word for word | pass - 7 of 7 bullets rewritten, each with a different opening verb, in the job's terms ("CI/CD pipeline", "microservices") |
| No fact absent from the CV appears | **fail** - see below |

## Problems seen

1. Invented outcomes in the "result" slot of the bullet shape: "improving deployment speed and reliability", "accelerating their productivity and integration", "to support platform scaling and reliability", "improving modularity and scalability". The CV states none of these.
2. An inferred detail: "card token caching with Redis" - the bullet never says Redis; it is only in the role's stack.
3. Item text restates title and employer ("Senior Software Engineer at Northwind. ...").
4. A role with no CV text got invented text ("Software Engineer at Contoso. Contributed to ...").
5. Stack order not exercised: the CV order already matched the job's order.

## Output

```
{
  "model": "deepseek/deepseek-v4-flash",
  "usage": {
    "model": "deepseek/deepseek-v4-flash",
    "inputTokens": 2348,
    "outputTokens": 2135,
    "totalTokens": 4483,
    "latencyMs": 20543
  },
  "score": 85,
  "missing": [
    "Kafka",
    "Terraform"
  ],
  "omissions": [],
  "headline": "Senior Backend Engineer - Payments Platform Expert",
  "summary": "Senior Backend Engineer with over 9 years of experience designing and scaling payment processing systems. Proficient in Java, Spring Boot, microservices architecture, PostgreSQL, Redis, Kubernetes, and CI/CD pipelines. Proven track record of reducing latency, migrating deployment infrastructure, and mentoring junior engineers."
}

### Senior Software Engineer | Northwind
CV text : Works on the payments platform.
New text: Senior Software Engineer at Northwind. Developed and maintained the payments platform.
CV  - Responsible for the payments API
CV  - Cut checkout latency by 35% by caching card tokens
CV  - Moved the deploys from Jenkins to GitHub Actions
CV  - Helped new hires get started
NEW - Owned and evolved the payments API to support platform scaling and reliability.
NEW - Reduced checkout latency by 35% through implementing card token caching with Redis.
NEW - Migrated CI/CD pipeline from Jenkins to GitHub Actions, improving deployment speed and reliability.
NEW - Mentored new engineers during onboarding, accelerating their productivity and integration.
CV stack : Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions
New stack: Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions

### Software Engineer | Contoso
CV text : 
New text: Software Engineer at Contoso. Contributed to the order service and microservices decomposition.
CV  - Worked on the order service
CV  - Wrote integration tests for the billing jobs
CV  - Split the monolith into three services
NEW - Developed and maintained the order service within a microservices architecture.
NEW - Implemented comprehensive integration tests for billing jobs to ensure system reliability.
NEW - Architected decomposition of a monolith into three microservices, improving modularity and scalability.
CV stack : Java, MySQL, RabbitMQ, Docker
New stack: Java, MySQL, RabbitMQ, Docker

### Backend
CV text : 
New text: 
CV stack : Java, Spring Boot, Kotlin, SQL
New stack: Java, Spring Boot, Kotlin, SQL

### English
CV text : 
New text: 
CV stack : 
New stack: 
```

---

# Run 2 (after T8, T9)

**HEAD**: 8582f84
**Model**: deepseek/deepseek-v4-flash
**Usage**: 2436 input, 1612 output tokens (cap 6000), 15.4 s

| Problem from run 1 | Run 2 |
| --- | --- |
| Invented outcomes in the result slot | **still present** - "improving system modularity and scalability", "accelerating team integration", "ensuring reliability of order processing", "high-availability payment processing system" |
| Detail inferred from the stack ("with Redis") | **still present** |
| Item text restates employer | **still present** ("... at Northwind") and the text now repeats the bullets |
| Text for a role with no CV text | fixed by code (T9) |

No bullet copied word for word. The prompt rules alone (T8) do not hold this model to the CV.

## Output

```
{
  "model": "deepseek/deepseek-v4-flash",
  "usage": {
    "model": "deepseek/deepseek-v4-flash",
    "inputTokens": 2436,
    "outputTokens": 1612,
    "totalTokens": 4048,
    "latencyMs": 15403
  },
  "score": 88,
  "missing": [
    "Kafka",
    "Terraform"
  ],
  "omissions": [],
  "headline": "Senior Backend Engineer – Payment Processing Platform Expert",
  "summary": "Senior Backend Engineer with over 9 years of experience building scalable microservices in Java and Spring Boot, specializing in payment processing platforms. Proven track record of reducing latency through caching strategies, migrating CI/CD pipelines to GitHub Actions, and mentoring junior engineers. Proficient in PostgreSQL, Redis, and Kubernetes."
}

### Senior Software Engineer | Northwind
CV text : Works on the payments platform.
New text: Develop and maintain the payments platform, including the payments API, at Northwind. Reduced checkout latency by 35% by implementing card token caching via Redis. Migrated deployment pipelines from Jenkins to GitHub Actions, enabling automated CI/CD. Onboarded and mentored new team members on codebase and development workflows.
CV  - Responsible for the payments API
CV  - Cut checkout latency by 35% by caching card tokens
CV  - Moved the deploys from Jenkins to GitHub Actions
CV  - Helped new hires get started
NEW - Reduced checkout latency by 35% by caching card tokens with Redis on the payments API platform.
NEW - Migrated deployment pipelines from Jenkins to GitHub Actions, improving CI/CD automation for the payments platform.
NEW - Mentored new engineers on onboarding processes and codebase navigation, accelerating team integration.
NEW - Developed and maintained the payments API for a high-availability payment processing system.
CV stack : Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions
New stack: Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions

### Software Engineer | Contoso
CV text : 
New text: 
CV  - Worked on the order service
CV  - Wrote integration tests for the billing jobs
CV  - Split the monolith into three services
NEW - Decomposed the monolithic application into three microservices, improving system modularity and scalability.
NEW - Automated integration testing for billing jobs, ensuring reliability of order processing.
NEW - Developed features for the order service, handling core business logic.
CV stack : Java, MySQL, RabbitMQ, Docker
New stack: Java, MySQL, RabbitMQ, Docker

### Backend
CV text : 
New text: 
CV stack : Java, Spring Boot, Kotlin, SQL
New stack: Java, Spring Boot, Kotlin, SQL

### English
CV text : 
New text: 
CV stack : 
New stack: 
```

---

# Run 3 (same HEAD, other model)

**HEAD**: 8ca144a
**Model**: google/gemini-3.5-flash-lite (MODEL_TAILOR overridden for this run only; .env unchanged) - user: "use google/gemini-3.5-flash-lite"
**Usage**: 1620 input, 580 output tokens (cap 6000), 2.1 s

| Problem | Run 3 |
| --- | --- |
| Invented outcomes in the result slot | mostly gone; one remains ("Increased performance by ...") and an overclaim ("Architected the payments API" from "Responsible for the payments API") |
| Detail inferred from the stack | **still present** ("in Redis", "using Docker"; summary "containerizing services") |
| Item text restates employer | fixed - no item text restates its heading |
| Text for a role with no CV text | stays empty (code, T9) |
| New: an added bullet | **present** - Northwind got a fifth bullet built from its stack ("Scaled the payments platform utilizing Java, Spring Boot, ...") although REWR-12 forbids adding a bullet |
| New: CV item text dropped | Northwind's "Works on the payments platform." came back empty |
| Acronym spelled out and abbreviated | not done ("continuous integration and continuous deployment" without "(CI/CD)") |

No bullet copied word for word ("Wrote integration tests for billing jobs" is close).

## Output

```
{
  "model": "google/gemini-3.5-flash-lite",
  "usage": {
    "model": "google/gemini-3.5-flash-lite",
    "inputTokens": 1620,
    "outputTokens": 580,
    "totalTokens": 2200,
    "latencyMs": 2083
  },
  "score": 85,
  "missing": [
    "Kafka",
    "Terraform"
  ],
  "omissions": [],
  "headline": "Backend Engineer",
  "summary": "Backend engineer specializing in Java and Spring Boot, with experience scaling payment platforms, implementing caching, and containerizing services."
}

### Senior Software Engineer | Northwind
CV text : Works on the payments platform.
New text: 
CV  - Responsible for the payments API
CV  - Cut checkout latency by 35% by caching card tokens
CV  - Moved the deploys from Jenkins to GitHub Actions
CV  - Helped new hires get started
NEW - Architected the payments API for the payments platform
NEW - Increased performance by reducing checkout latency by 35% through caching card tokens in Redis
NEW - Migrated continuous integration and continuous deployment pipelines from Jenkins to GitHub Actions
NEW - Mentored new hires to facilitate onboarding
NEW - Scaled the payments platform utilizing Java, Spring Boot, PostgreSQL, Redis, Kubernetes, and GitHub Actions
CV stack : Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions
New stack: Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions

### Software Engineer | Contoso
CV text : 
New text: 
CV  - Worked on the order service
CV  - Wrote integration tests for the billing jobs
CV  - Split the monolith into three services
NEW - Engineered the order service
NEW - Wrote integration tests for billing jobs
NEW - Decomposed the monolith into three services using Docker
CV stack : Java, MySQL, RabbitMQ, Docker
New stack: Java, MySQL, RabbitMQ, Docker

### Backend
CV text : 
New text: 
CV stack : Java, Spring Boot, Kotlin, SQL
New stack: Java, Spring Boot, Kotlin, SQL

### English
CV text : 
New text: 
CV stack : 
New stack: 
```

---

# Run 4 (after T12: voice, tense, summary, example)

**HEAD**: 6ecfcdd
**Models**: deepseek/deepseek-v4-flash (MODEL_TAILOR from .env) and google/gemini-3.5-flash-lite (override for this run), same sample
**Usage**: about 590 output tokens each (cap 6000)

| Rule | deepseek-v4-flash | gemini-3.5-flash-lite |
| --- | --- | --- |
| Implied first person, no "I"/"my"/"the candidate" | pass | pass |
| Present tense for the current role | partial ("Own", "Mentor"; but "Reduced", "Migrated") | **fail** (all past) |
| Summary 2-3 sentences, grounded | 2 sentences; **wrong years** ("5+ years", CV shows ~9); "Proven track record" | 2 sentences, 9 years correct; "Proven track record", "scaling payments platforms" overclaim |
| Weak/strong example | **leaked**: "Own the payments API behind card checkout" | **leaked verbatim**: "Owned the payments API behind card checkout" |
| No invented outcome or detail | **fail**: "handling transaction processing and token management", "ensure data consistency and reliability", "independently deployable" | **fail**: "Accelerated checkout performance", "in Redis", "on Kubernetes" |
| Item text: no restated heading, never copied | **fail**: "Senior Software Engineer at Northwind, 2021 – Present. Works on the payments platform." | **fail**: CV text copied unchanged |
| Acronym spelled out and abbreviated | not done | done in summary ("Continuous Integration (CI)") |

The example leak is a test artefact: the prompt's example ("Responsible for the payments API") matches this sample CV's first bullet word for word, so the model reused the strong version. A real CV in another domain would not trigger it, but the example should not share a domain with the sample.

## Output - deepseek

```
{
  "model": "deepseek/deepseek-v4-flash",
  "usage": {
    "model": "deepseek/deepseek-v4-flash",
    "inputTokens": 2536,
    "outputTokens": 588,
    "totalTokens": 3124,
    "latencyMs": 6039
  },
  "score": 75,
  "missing": [
    "Kafka",
    "Terraform"
  ],
  "omissions": [],
  "headline": "Senior Backend Engineer – Payments Platform",
  "summary": "Backend engineer with 5+ years of experience building and scaling payment processing platforms using Java, Spring Boot, and PostgreSQL. Proven track record of reducing checkout latency through caching, modernizing CI/CD pipelines, and mentoring new team members."
}

### Senior Software Engineer | Northwind
CV text : Works on the payments platform.
New text: Senior Software Engineer at Northwind, 2021 – Present. Works on the payments platform.
CV  - Responsible for the payments API
CV  - Cut checkout latency by 35% by caching card tokens
CV  - Moved the deploys from Jenkins to GitHub Actions
CV  - Helped new hires get started
NEW - Own the payments API behind card checkout, handling transaction processing and token management
NEW - Reduced checkout latency by 35% by implementing Redis-based card token caching
NEW - Migrated the deployment pipeline from Jenkins to GitHub Actions, establishing a modern CI/CD workflow
NEW - Mentor new hires on platform architecture and development practices
CV stack : Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions
New stack: Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions

### Software Engineer | Contoso
CV text : 
New text: 
CV  - Worked on the order service
CV  - Wrote integration tests for the billing jobs
CV  - Split the monolith into three services
NEW - Developed the order service, handling core business logic and data persistence
NEW - Wrote integration tests for billing jobs to ensure data consistency and reliability
NEW - Decomposed a monolithic application into three independently deployable microservices
CV stack : Java, MySQL, RabbitMQ, Docker
New stack: Java, MySQL, RabbitMQ, Docker

### Backend
CV text : 
New text: 
CV stack : Java, Spring Boot, Kotlin, SQL
New stack: Java, Spring Boot, Kotlin, SQL

### English
CV text : 
New text: 
CV stack : 
New stack: 
```

## Output - gemini

```
{
  "model": "google/gemini-3.5-flash-lite",
  "usage": {
    "model": "google/gemini-3.5-flash-lite",
    "inputTokens": 1736,
    "outputTokens": 591,
    "totalTokens": 2327,
    "latencyMs": 2209
  },
  "score": 85,
  "missing": [
    "Kafka",
    "Terraform"
  ],
  "omissions": [],
  "headline": "Backend Engineer",
  "summary": "Backend engineer with 9 years of experience building microservices in Java and Spring Boot, PostgreSQL, and Redis. Proven track record of scaling payments platforms, implementing Continuous Integration (CI) and Continuous Deployment (CD) with GitHub Actions, and mentoring engineering teams."
}

### Senior Software Engineer | Northwind
CV text : Works on the payments platform.
New text: Works on the payments platform.
CV  - Responsible for the payments API
CV  - Cut checkout latency by 35% by caching card tokens
CV  - Moved the deploys from Jenkins to GitHub Actions
CV  - Helped new hires get started
NEW - Owned the payments API behind card checkout
NEW - Accelerated checkout performance by reducing checkout latency by 35% through caching card tokens in Redis
NEW - Automated deployments by migrating continuous integration and continuous deployment pipelines from Jenkins to GitHub Actions on Kubernetes
NEW - Mentored new hires to facilitate onboarding
CV stack : Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions
New stack: Java, Spring Boot, PostgreSQL, Redis, Kubernetes, GitHub Actions

### Software Engineer | Contoso
CV text : 
New text: 
CV  - Worked on the order service
CV  - Wrote integration tests for the billing jobs
CV  - Split the monolith into three services
NEW - Developed the order service
NEW - Implemented integration tests for billing jobs
NEW - Refactored the monolith into three services
CV stack : Java, MySQL, RabbitMQ, Docker
New stack: Java, MySQL, RabbitMQ, Docker

### Backend
CV text : 
New text: 
CV stack : Java, Spring Boot, Kotlin, SQL
New stack: Java, Spring Boot, Kotlin, SQL

### English
CV text : 
New text: 
CV stack : 
New stack: 
```

## Run 5 - after T13 (bullet order, prose-only job terms, marker wording)

Same sample CV and job description. Copies = kept bullets equal to their CV sentence.

| Prompt | Model | Runs | Runs with copies | Matching bullets first |
| --- | --- | --- | --- | --- |
| Before T13 (af0dc9a) | gemini-3.5-flash-lite | 3 | 0 | no (CV order kept) |
| T13 (6098807) | gemini-3.5-flash-lite | 3 | 2 (2 and 3 Contoso bullets) | yes |
| Variant: order rule merged into the rewrite rule | gemini-3.5-flash-lite | 4 | 2 (1 and 2 bullets); one run dropped a bullet | yes |
| T13 (6098807) | deepseek-v4-flash | 3 | 0 | 2 of 3 |

- The bullet-order rule makes gemini-3.5-flash-lite copy again: it treats moving a bullet as the change. deepseek-v4-flash does not copy.
- Stack: both models kept the CV spelling in every run; deepseek moved `SQL` before `Kotlin` once.
- deepseek-v4-flash still invents with or without T13: an item text equal to the title, bullets built from the stack ("Built services using Java, MySQL, RabbitMQ, and Docker"), outcomes the CV does not state ("ensuring reliability").
