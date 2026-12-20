# 0003: Organisations from day one with a personal workspace

Date: 2026-12-20. Status: accepted by the product owner.

## Decision

Product data belongs to an organisation, never directly to a user. Sign-up
creates a profile, a personal organisation and an owner membership. Roles are
owner, admin, member and viewer.

In Milestone 1 users cannot create team organisations, invite members or
change roles. Those arrive in a later milestone with their own policies and
tests.

## Why

Consultants and teams are target customers. Moving ownership from users to
organisations later would mean migrating every product table.
