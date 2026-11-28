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
