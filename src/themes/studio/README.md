# Studio theme

`studio` is the imported layout/theme pack for the current platform workbench.
It is selected from runtime JSON with:

```json
{
  "theme": {
    "templatePack": "studio"
  },
  "styles": {
    "css": [
      {
        "href": "/src/themes/studio/style.css",
        "rel": "stylesheet",
        "async": "noValue"
      }
    ]
  }
}
```

The HTML files stay as source templates. `templateDescriptors.js` maps them to
component `RoleTemplate` descriptors, so the runtime still uses the same
`data-ym-role` and `data-dnd-*` contract as the default component templates.
