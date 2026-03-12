# Changelog

## 1.0.0 - 2026-03-12

- Canonicalized the platform around explicit owners for tabs, content hosting, plugin runtime, record/replay, queue transport, and DnD.
- Removed legacy transport maps and moved built-in component transport into dedicated adapters instead of domain owners.
- Split plugin runtime into definition, assembly, instance, capability resolution, deferred activation, and reference resolution.
- Promoted `family + room` routing to live runtime behavior, including hierarchical room matching.
- Made manifest-first external plugin loading canonical with `manifestRef + createPlugin(context)`.
- Normalized queue transport as a pluggable transport layer with local async and worker-backed implementations.
- Cleaned release-facing smoke/runtime overlays and aligned sample env configs with the current transport and plugin contracts.
