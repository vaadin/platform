Artur suggested looking at how Hilla deals with TS 6 and 7, and I think they already hit exactly this: vaadin/hilla#5998, vaadin/hilla#5999 and vaadin/hilla#6021.

As I understand #6021, the idea is that in an application the `typescript` specifier belongs to the application, and Flow pins it to TypeScript 7, which only ships the native compiler. So instead of migrating the API calls, they import the API by a name the application does not own.

`@typescript/typescript6` seems to be the classic JavaScript compiler under a stable package name, keeping the usual `main` and `types`. If I got it right, `transform-util.ts` and `transform-ts-view.ts` would only need one line each:

```ts
-import ts from 'typescript';
+import ts from '@typescript/typescript6';
```

I checked and `isIdentifier`, `createSourceFile`, `ScriptTarget`, `SourceFile` and `Node` are all there, so I believe no call site would change. Hilla declares it at their root like this:

```json
"@typescript/typescript6": "6.0.2",
"typescript":              "npm:@typescript/typescript6@6.0.2"
```

One caveat, as far as I can tell: that second line does not transfer here. Hilla's root is not a Flow managed application, and #5999 is about excluding `typescript` from their alignment with Flow. This repo does follow Flow, so `typescript` stays at 7.0.2 and I think the `@typescript-eslint` peer conflict above still needs a separate answer.
