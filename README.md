# highlightjs-8th &middot; [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/exercism/highlightjs-8th/blob/main/LICENSE) [![npm version](https://img.shields.io/npm/v/@exercism/highlightjs-8th.svg?style=flat)](https://www.npmjs.com/package/@exercism/highlightjs-8th)

This repository contains a highlight.js plugin for the [8th language](https://8th-dev.com/).
It registers the language as `8th`.

## Installation

To install the package, run:

```shell
npm install @exercism/highlightjs-8th
```

Then register the language:

```javascript
import hljs from "highlight.js";
import hljsDefine8th from "@exercism/highlightjs-8th";

hljs.registerLanguage("8th", hljsDefine8th);
```

## Updating the word list

The grammar highlights 8th's global words and any word in a built-in namespace (such as `a:map` or `s:len`).
To refresh the lists from the [8th word list](https://8th-dev.com/words.html), run:

```shell
bun run fetch-words
```

## Publish on NPM

To publish the package, run:

```shell
bun publish
```

## Local development

First, install the dependencies:

```shell
bun install
```

Then run:

```shell
bun dev
```

This will start a [Vite dev server](https://vite.dev/) that shows some highlighted 8th code.

To run the tests, run:

```shell
bun test
```

Each `.txt` file in `test/markup/` is highlighted and compared with its `.expected` file.
The `example-*` files are example solutions from the [8th track](https://github.com/exercism/8th).
