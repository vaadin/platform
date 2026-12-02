The [Vaadin Quarkus integration docs](https://vaadin.com/docs/latest/flow/integrations/quarkus) give contradictory advice on BOM ordering:

- The [Getting Started section](https://vaadin.com/docs/latest/flow/integrations/quarkus#quarkus.prerequisites) shows Quarkus BOM first (default generator order)
- The [Known Issues section](https://vaadin.com/docs/latest/flow/integrations/quarkus#quarkus.vaadin.knownissues) recommends putting Vaadin BOM first to fix JNA conflicts

Following the "Known Issues" advice is what triggers this Jackson conflict. In Maven, the first BOM wins version resolution, so putting Vaadin BOM first makes Jackson 3.x (`tools.jackson.core`) take precedence over Jackson 2.x (`com.fasterxml.jackson`), which breaks Vert.x/Quarkus.

The docs should either:
- Remove the advice to reorder BOMs (since it now causes a worse problem than the one it solves)
- Or suggest a targeted fix for JNA (explicit version override) instead of a blanket BOM reorder
