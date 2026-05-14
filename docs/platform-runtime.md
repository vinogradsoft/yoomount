# Platform Runtime

This file is normative for DnD, bus, transport, plugins, and replay.

## DnD rules

### DnD is a platform capability

Drag-and-drop must be implemented as a reusable platform capability, not as ad hoc logic inside individual leaf items.

Preferred DnD layers:
- runtime/session
- behavior/capability
- drop surfaces
- coordinator/program for composite targets
- preview projector
- feedback renderer/projector

### Reorder belongs to the owner

If something is reordered inside a container, reorder logic belongs to the container/coordinator/program level.

Leaf items may describe drag payload.
Leaf items must not own reorder behavior.

### Composite drop targets must be explicit

If a component behaves as one logical drop target across several areas, model this explicitly with:
- multiple drop surfaces/zones
- grouped or selective highlighting
- coordinator/program logic

### Separate domain DnD logic from visual feedback

Do not mix:
- accept/drop decision logic
- DOM mutations
- CSS feedback toggling
- marker/overlay rendering

Behavior/program objects should return declarative intent.
UI/rendering should draw the feedback and preview.

## Bus and transport

### The bus is generic platform infrastructure

The bus exists for:
- transport
- coordination
- plugin interaction
- pipeline composition
- runtime lifecycle
- record/replay
- tracing
- automation participants
- remote/LLM participants

Do not narrow the bus itself to one domain such as workspace, menu, or editor.

### Plugin cooperation model

Plugins may act as:
- producer
- consumer
- transformer
- reactor
- observer
- pipeline participant
- hidden service
- visual tool
- automation actor
- transport adapter
- replay policy contributor
- capability provider

The platform must support independent plugins and cooperating plugins alike.

### Plugin runtime identity

`pluginId` identifies the plugin definition or component type.
It must not be used as the unique runtime identity of a concrete instance.

Concrete runtime instances are identified by `instanceId`.
For component plugins, `runtime.instanceName` in the component config is the stable configured instance identity and is assigned as the runtime `instanceId`.
If no configured instance name exists, the registry may assign a generated instance id under the plugin id.

Runtime rooms are message routing scopes.
A component plugin may declare `runtime.room` so that several instances of the same `pluginId` can accept the same semantic messages without colliding.

### Capability contracts over plugin-name coupling

Prefer capability contracts over hardcoded knowledge of specific plugin ids.

Prefer depending on:
- a declared capability
- a message family
- a semantic contract
- a role fulfilled by another participant

If plugin-id coupling is unavoidable, keep it local and explicit.

### Transport vs domain ownership

A domain owner must not become a bus transport endpoint by default.

If semantic transport is needed, prefer a dedicated transport adapter/plugin that translates bus messages into canonical owner API calls.

The bus transports and coordinates.
The owner mutates state.

### Message families

Bus messages should be classified by purpose.

Typical families:
- runtime/provisioning
- lifecycle policy
- platform UI
- commands
- facts/events
- requests
- pipeline/inter-plugin
- replay/meta
- transport/debug

Different families may have different routing, filtering, recording, replay, and tracing policies.

## Replay and recording

### Generic replay vs domain planning

Replay must remain generic.

Replay should work by:
- reading recorded bus envelopes
- filtering messages
- mutating/adapting messages when needed
- remapping ids/session/plugin aliases
- re-emitting messages through the bus

Domain knowledge belongs in replay policies, filters, mutators, and adapters, not in dedicated replay executors for every domain.

### Replay adaptation model

If plugin-specific replay behavior is needed, contribute it through:
- replay filters
- replay mutators
- alias/id remapping rules
- readiness checks
- policy packs

### Record semantic change, not visual noise

Prefer recording:
- commands
- accepted requests
- facts that represent meaningful state transitions
- relevant pipeline outputs
- semantic inter-plugin coordination points
- user-visible state changes worth replaying

Do not record:
- mousemove
- hover
- visual-only feedback
- layout recalculation
- overflow refresh
- focus restoration
- transient DOM noise
- internal rendering-only noise

### Planner/scenario layer is optional

Planning/scenario execution is optional infrastructure layered above the bus.

Use it for:
- tutorial flows
- macro editing
- human-readable scenarios
- LLM-generated plans
- high-level recipes

Do not let a scenario executor become the meaning of the bus itself.

## Platform/application split

The platform is responsible for:
- component model
- composition rules
- model/UI contracts
- plugin loading and runtime lifecycle
- bus/message infrastructure
- replay/record infrastructure
- extension and capability contracts
- generic interaction systems such as DnD, menus, and popups

Applications built on top may define:
- workbench profile
- command vocabulary
- plugin composition
- replay policy defaults
- UI composition rules
- domain capabilities

Do not hardcode one specific end-user product model into the platform core.
