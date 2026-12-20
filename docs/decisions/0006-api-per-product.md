# 0006: One API deployment per product on a shared Python library

Date: 2026-12-20. Status: accepted by the product owner.

## Decision

Each product has its own FastAPI app and deployment. Common backend code lives
in `python/platform_core` (and later `python/platform_ai`).

## Why

A deploy or a load spike in one product cannot take down another. The cost is
one more service per product, which only matters once MarketMind exists. If
cost matters then, two products can share a deployment because neither imports
the other.
