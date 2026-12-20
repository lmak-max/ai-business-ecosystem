# 0002: One Supabase project per environment, one schema per product

Date: 2026-12-20. Status: accepted by the product owner.

## Decision

Each environment (development now, production before launch) has one Supabase
project shared by all products. Identity and organisations are shared tables in
`public`. Each product has its own schema (`venturelab`, later `marketmind`,
`storycraft`).

Schemas are an organising boundary, not a security boundary: every table also
has explicit grants and Row Level Security.

## Why

A person uses one account across products. Organisations, billing readiness
and later cross-product handoffs need shared identity.

## Consequences

- Each product domain still needs its own sign-in (sessions are per domain).
- Auth emails must be branded per product (Send Email Hook or per-product
  templates) before a second product launches.
- An outage or a bad migration affects every product, so migrations are tested
  in CI first and production is a separate project.
