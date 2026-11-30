import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap9 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap9;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP2 = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP2;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path21) {
      const ctrl = callVisitor(key, node, visitor, path21);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path21, ctrl);
        return visit_(key, ctrl, visitor, path21);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path21 = Object.freeze(path21.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path21);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path21 = Object.freeze(path21.concat(node));
          const ck = visit_("key", node.key, visitor, path21);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path21);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP2;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path21) {
      const ctrl = await callVisitor(key, node, visitor, path21);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path21, ctrl);
        return visitAsync_(key, ctrl, visitor, path21);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path21 = Object.freeze(path21.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path21);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path21 = Object.freeze(path21.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path21);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path21);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path21) {
      if (typeof visitor === "function")
        return visitor(key, node, path21);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path21);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path21);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path21);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path21);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path21);
      return void 0;
    }
    function replaceNode(key, path21, node) {
      const parent = path21[path21.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path21, value) {
      let v = value;
      for (let i = path21.length - 1; i >= 0; --i) {
        const k = path21[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path21) => path21 == null || typeof path21 === "object" && !!path21[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path21, value) {
        if (isEmptyPath(path21))
          this.add(value);
        else {
          const [key, ...rest] = path21;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path21) {
        const [key, ...rest] = path21;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path21, keepScalar) {
        const [key, ...rest] = path21;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path21) {
        const [key, ...rest] = path21;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path21, value) {
        const [key, ...rest] = path21;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json2 = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json2;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json2[i]; ch; ch = json2[++i]) {
        if (ch === " " && json2[i + 1] === "\\" && json2[i + 2] === "n") {
          str += json2.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json2[i + 1]) {
            case "u":
              {
                str += json2.slice(start, i);
                const code = json2.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json2.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json2[i + 2] === '"' || json2.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json2.slice(start, i) + "\n\n";
                while (json2[i + 2] === "\\" && json2[i + 3] === "n" && json2[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json2[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json2.slice(start) : json2;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify4(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify4;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify4 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify4.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify4.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify4 = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify4.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify4 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify5 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify5(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify4.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify4.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify4 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify4.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify4.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify4.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path21, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path21, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path21) {
        if (Collection.isEmptyPath(path21)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path21) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path21, keepScalar) {
        if (Collection.isEmptyPath(path21))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path21, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path21) {
        if (Collection.isEmptyPath(path21))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path21) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path21, value) {
        if (Collection.isEmptyPath(path21)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path21), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path21, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json: json2, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json2,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap9 = fc.start.source === "{";
      const fcName = isMap9 ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap9 ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap9 && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap9 && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap9 && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap9) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap9 ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify4 = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify4;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP2 = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP2;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path21) => {
      let item = cst;
      for (const [field, index] of path21) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path21) => {
      const parent = visit.itemAtPath(cst, path21.slice(0, -1));
      const field = path21[path21.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path21, item, visitor) {
      let ctrl = visitor(item, path21);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path21.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path21);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path21) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument9(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse2(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument9(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify4(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse2;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument9;
    exports.stringify = stringify4;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/mcp-stdio.js
import readline from "node:readline";
var MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
function createMcpRelay({ url, keyEnvVar = "AGENTPLAYBOOKS_API_KEY", keyHeader = "X-API-Key", env = process.env, fetchImpl = fetch, signal, allowInsecureHttp = false, credential }) {
  const endpoint = new URL(url);
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash || !/\/api\/mcp\/(?:manage|[a-f0-9-]+)$/i.test(endpoint.pathname) || !(endpoint.protocol === "https:" || endpoint.protocol === "http:" && (allowInsecureHttp || ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname)))) {
    throw new Error("Use an AgentPlaybooks HTTPS MCP endpoint (localhost HTTP is also supported).");
  }
  if (!/^[A-Z_][A-Z0-9_]*$/.test(keyEnvVar) || !["X-API-Key", "Authorization"].includes(keyHeader)) throw new Error("Invalid credential reference or header.");
  let session, protocol;
  return async (message) => {
    const hasId = Object.hasOwn(message ?? {}, "id");
    const id = hasId ? message.id : null;
    const error = (code, text) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
    if (!message || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") return error(-32600, "Invalid JSON-RPC request.");
    if (message.method === "ping") return hasId ? { jsonrpc: "2.0", id, result: {} } : null;
    let headers;
    if (credential) {
      let authorization;
      try {
        authorization = await credential();
      } catch (failure) {
        return hasId ? error(-32001, failure instanceof Error ? failure.message : "Sign-in required.") : null;
      }
      headers = { "Content-Type": "application/json", Accept: "application/json", Authorization: authorization };
    } else {
      const key = env[keyEnvVar];
      if (!key) return hasId ? error(-32001, `Configure ${keyEnvVar} in the selected profile's secret environment.`) : null;
      headers = { "Content-Type": "application/json", Accept: "application/json", [keyHeader]: key };
    }
    if (session) headers["Mcp-Session-Id"] = session;
    if (protocol) headers["MCP-Protocol-Version"] = protocol;
    try {
      const timeout = AbortSignal.timeout(9e4);
      const response = await fetchImpl(endpoint.href, {
        method: "POST",
        headers,
        body: JSON.stringify(message),
        redirect: "error",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      });
      if (!response.ok) {
        await response.body?.cancel();
        return hasId ? error(-32e3, `AgentPlaybooks HTTP ${response.status}.`) : null;
      }
      session = response.headers.get("mcp-session-id") ?? session;
      if (!hasId) {
        await response.body?.cancel();
        return null;
      }
      const reader = response.body.getReader();
      const chunks = [];
      let size = 0;
      try {
        for (; ; ) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_RESPONSE_BYTES) throw new Error("Response too large");
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (result.jsonrpc !== "2.0" || result.id !== id || !("result" in result || "error" in result)) throw new Error("Invalid response");
      if (message.method === "initialize" && result.result?.protocolVersion) protocol = result.result.protocolVersion;
      return result;
    } catch {
      return hasId ? error(-32e3, "AgentPlaybooks connection failed or returned an invalid response; no automatic retry was made.") : null;
    }
  };
}
async function runMcpStdio(options = {}) {
  const input = options.input ?? process.stdin, output = options.output ?? process.stdout;
  const controller = new AbortController();
  const relay = createMcpRelay({ ...options, signal: controller.signal });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  const pending = /* @__PURE__ */ new Set();
  const send = (message) => {
    if (message) output.write(JSON.stringify(message) + "\n");
  };
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON." } });
        continue;
      }
      if (pending.size >= 16) {
        if (Object.hasOwn(message ?? {}, "id")) send({ jsonrpc: "2.0", id: message.id, error: { code: -32e3, message: "Too many concurrent requests." } });
        continue;
      }
      const task = relay(message).then(send).finally(() => pending.delete(task));
      pending.add(task);
    }
  } finally {
    controller.abort();
    await Promise.allSettled(pending);
    lines.close();
  }
}

// src/entra.js
import crypto2 from "node:crypto";
import { spawn } from "node:child_process";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// src/oauth.js
import crypto from "node:crypto";
import http from "node:http";
function base64url(buffer) {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function pkcePair(randomBytes = crypto.randomBytes) {
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge, method: "S256" };
}
function randomState(randomBytes = crypto.randomBytes) {
  return base64url(randomBytes(16));
}
function buildAuthorizeUrl({
  authorizationUrl,
  clientId,
  redirectUri,
  scopes = [],
  state,
  challenge,
  extraParams = {}
}) {
  if (!authorizationUrl) throw new Error("The connection template has no authorization_url.");
  if (!clientId) throw new Error("A client_id is required to ask for consent.");
  const url = new URL(authorizationUrl);
  const params = url.searchParams;
  params.set("response_type", "code");
  params.set("client_id", clientId);
  params.set("redirect_uri", redirectUri);
  params.set("state", state);
  params.set("code_challenge", challenge);
  params.set("code_challenge_method", "S256");
  if (scopes.length > 0) params.set("scope", scopes.join(" "));
  for (const [key, value] of Object.entries(extraParams)) params.set(key, value);
  return url.toString();
}
function interpretCallback(query, expectedState) {
  const state = query.get("state");
  if (state !== expectedState) {
    return { ok: false, reason: "state-mismatch", message: "The redirect did not come from this request." };
  }
  const error = query.get("error");
  if (error) {
    const description = query.get("error_description");
    return { ok: false, reason: error, message: description || `The provider refused: ${error}.` };
  }
  const code = query.get("code");
  if (!code) {
    return { ok: false, reason: "no-code", message: "The redirect carried no authorization code." };
  }
  return { ok: true, code };
}
function startCallbackServer({ path: path21 = "/callback", timeoutMs = 3e5, createServer = http.createServer } = {}) {
  let resolveCallback;
  let rejectCallback;
  const callback = new Promise((resolve, reject) => {
    resolveCallback = resolve;
    rejectCallback = reject;
  });
  let settled = false;
  const server = createServer((request2, response) => {
    const url = new URL(request2.url, "http://127.0.0.1");
    if (url.pathname !== path21) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Consent received. You can close this tab and return to the terminal.\n");
    if (!settled) {
      settled = true;
      resolveCallback(url.searchParams);
      server.close();
    }
  });
  const timer = setTimeout(() => {
    if (!settled) {
      settled = true;
      rejectCallback(new Error("Timed out waiting for the provider to redirect back."));
      server.close();
    }
  }, timeoutMs);
  if (typeof timer.unref === "function") timer.unref();
  const ready = new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(typeof address === "object" && address ? address.port : 0);
    });
  });
  return {
    ready,
    callback: callback.finally(() => clearTimeout(timer)),
    close: () => {
      clearTimeout(timer);
      server.close();
    }
  };
}

// src/entra.js
var RENEW_MARGIN_SECONDS = 120;
var MICROSOFT = "https://login.microsoftonline.com";
function storePath(homedir = os.homedir()) {
  return path.join(homedir, ".agentplaybooks", "entra.json");
}
function base64url2(buffer) {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function jwtClaims(token) {
  try {
    const payload = String(token).split(".")[1];
    return JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  } catch {
    return null;
  }
}
var DPAPI_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  "Add-Type -AssemblyName System.Security",
  "$mode=[Console]::In.ReadLine()",
  "$data=[Convert]::FromBase64String([Console]::In.ReadLine())",
  "$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser",
  "if($mode -eq 'protect'){$out=[Security.Cryptography.ProtectedData]::Protect($data,$null,$scope)}else{$out=[Security.Cryptography.ProtectedData]::Unprotect($data,$null,$scope)}",
  "[Console]::Out.Write([Convert]::ToBase64String($out))"
].join(";");
function dpapi(mode, buffer, { spawnImpl = spawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnImpl("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", DPAPI_SCRIPT], {
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true
    });
    const chunks = [];
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`Windows DPAPI ${mode} failed.`));
      resolve(Buffer.from(Buffer.concat(chunks).toString("utf8").trim(), "base64"));
    });
    child.stdin.end(`${mode}
${buffer.toString("base64")}
`);
  });
}
function fileStore({ homedir, platform = process.platform, protect = dpapi } = {}) {
  const file = storePath(homedir);
  const windows = platform === "win32";
  async function readAll() {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      if (error?.code === "ENOENT") return { version: 1, remotes: {} };
      throw new Error(`Cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  async function writeAll(value) {
    await mkdir(path.dirname(file), { recursive: true, mode: 448 });
    const temp = `${file}.${process.pid}.${crypto2.randomBytes(4).toString("hex")}.tmp`;
    await writeFile(temp, `${JSON.stringify(value, null, 2)}
`, { encoding: "utf8", mode: 384 });
    await rename(temp, file);
    await chmod(file, 384).catch(() => {
    });
  }
  return {
    async load(url) {
      const entry = (await readAll()).remotes?.[url];
      if (!entry?.data) return null;
      const raw = Buffer.from(entry.data, "base64");
      const plain = entry.scheme === "dpapi" ? await protect("unprotect", raw) : raw;
      return JSON.parse(plain.toString("utf8"));
    },
    async save(url, state) {
      const all = await readAll();
      const plain = Buffer.from(JSON.stringify(state), "utf8");
      const data = windows ? await protect("protect", plain) : plain;
      all.remotes = { ...all.remotes ?? {}, [url]: { scheme: windows ? "dpapi" : "plain", data: data.toString("base64") } };
      await writeAll(all);
    },
    async remove(url) {
      const all = await readAll();
      if (!all.remotes?.[url]) return false;
      delete all.remotes[url];
      if (Object.keys(all.remotes).length) await writeAll(all);
      else await rm(file, { force: true });
      return true;
    }
  };
}
async function json(response) {
  return response.json().catch(() => null);
}
async function fetchEntraConfig(url, { fetchImpl = fetch } = {}) {
  let response;
  try {
    response = await fetchImpl(`${url}/api/auth/entra`, { headers: { Accept: "application/json" }, redirect: "error" });
  } catch {
    throw new Error(`Cannot reach ${url}.`);
  }
  const body = await json(response);
  if (!response.ok || !body?.enabled) {
    throw new Error(`${url} does not offer Microsoft Entra ID sign-in (ENTRA_TENANT_ID / ENTRA_CLIENT_ID are not set there).`);
  }
  return { tenantId: body.tenant_id, clientId: body.client_id, scopes: body.scopes ?? ["openid", "profile", "email", "offline_access"] };
}
async function entraToken(config, params, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${MICROSOFT}/${config.tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: config.clientId, scope: config.scopes.join(" "), ...params }).toString(),
    redirect: "error"
  });
  const body = await json(response);
  if (!response.ok || typeof body?.id_token !== "string") {
    const error = new Error(`Microsoft Entra ID refused: ${body?.error_description?.split("\n")[0] || body?.error || response.status}`);
    error.code = body?.error;
    throw error;
  }
  return body;
}
async function exchangeIdToken(url, idToken, rawNonce, { fetchImpl = fetch } = {}) {
  const nonce = jwtClaims(idToken)?.nonce ? rawNonce : void 0;
  const response = await fetchImpl(`${url}/api/auth/entra`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ id_token: idToken, ...nonce ? { nonce } : {} }),
    redirect: "error"
  });
  const body = await json(response);
  if (!response.ok || typeof body?.access_token !== "string") {
    throw new Error(`${url} refused the Entra sign-in: ${body?.detail || body?.error || `HTTP ${response.status}`}`);
  }
  return body;
}
function sessionState(config, entra, session, rawNonce) {
  return {
    tenant_id: config.tenantId,
    client_id: config.clientId,
    scopes: config.scopes,
    refresh_token: entra.refresh_token,
    nonce: rawNonce,
    access_token: session.access_token,
    expires_at: session.expires_at,
    user: session.user
  };
}
async function loginWithEntra(url, {
  fetchImpl = fetch,
  openBrowser: openBrowser2,
  log = () => {
  },
  store = fileStore(),
  timeoutMs = 3e5,
  loginHint
} = {}) {
  const config = await fetchEntraConfig(url, { fetchImpl });
  const pkce = pkcePair();
  const state = randomState();
  const rawNonce = base64url2(crypto2.randomBytes(24));
  const nonceHash = crypto2.createHash("sha256").update(rawNonce).digest("hex");
  const server = startCallbackServer({ path: "/", timeoutMs });
  try {
    const port = await server.ready;
    const redirectUri = `http://localhost:${port}/`;
    const authorizeUrl = buildAuthorizeUrl({
      authorizationUrl: `${MICROSOFT}/${config.tenantId}/oauth2/v2.0/authorize`,
      clientId: config.clientId,
      redirectUri,
      scopes: config.scopes,
      state,
      challenge: pkce.challenge,
      extraParams: { nonce: nonceHash, response_mode: "query", ...loginHint ? { login_hint: loginHint } : {} }
    });
    log("Opening the Microsoft sign-in page. If no browser opens, visit:");
    log(authorizeUrl);
    if (openBrowser2) await openBrowser2(authorizeUrl);
    const outcome = interpretCallback(await server.callback, state);
    if (!outcome.ok) throw new Error(outcome.message);
    const entra = await entraToken(config, {
      grant_type: "authorization_code",
      code: outcome.code,
      redirect_uri: redirectUri,
      code_verifier: pkce.verifier
    }, { fetchImpl });
    if (!entra.refresh_token) throw new Error("Microsoft Entra ID issued no refresh token; the offline_access scope is needed.");
    const session = await exchangeIdToken(url, entra.id_token, rawNonce, { fetchImpl });
    const saved = sessionState(config, entra, session, rawNonce);
    await store.save(url, saved);
    return saved;
  } finally {
    server.close();
  }
}
async function refreshEntraSession(url, saved, { fetchImpl = fetch, store = fileStore() } = {}) {
  const config = { tenantId: saved.tenant_id, clientId: saved.client_id, scopes: saved.scopes };
  const entra = await entraToken(config, { grant_type: "refresh_token", refresh_token: saved.refresh_token }, { fetchImpl });
  const session = await exchangeIdToken(url, entra.id_token, saved.nonce, { fetchImpl });
  const next = sessionState(config, { refresh_token: entra.refresh_token || saved.refresh_token }, session, saved.nonce);
  await store.save(url, next);
  return next;
}
async function entraAccessToken(url, options = {}) {
  return (await entraSession(url, options)).access_token;
}
async function entraSession(url, { fetchImpl = fetch, store = fileStore(), now = () => Date.now() } = {}) {
  const saved = await store.load(url);
  if (!saved?.refresh_token) {
    throw new Error(`Not signed in to ${url} with Microsoft Entra ID. Run 'agentplaybooks login --entra --url=${url}'.`);
  }
  const current = (state) => ({ access_token: state.access_token, expires_at: state.expires_at });
  if (saved.access_token && saved.expires_at - RENEW_MARGIN_SECONDS > now() / 1e3) return current(saved);
  try {
    return current(await refreshEntraSession(url, saved, { fetchImpl, store }));
  } catch (error) {
    if (error?.code === "invalid_grant" || error?.code === "interaction_required") {
      throw new Error(`The Microsoft Entra ID sign-in for ${url} has expired or was revoked. Run 'agentplaybooks login --entra --url=${url}'.`);
    }
    throw error;
  }
}
async function entraStatus(url, { store = fileStore(), now = () => Date.now() } = {}) {
  const saved = await store.load(url);
  if (!saved) return { signedIn: false };
  return {
    signedIn: Boolean(saved.refresh_token),
    user: saved.user ?? null,
    tenantId: saved.tenant_id,
    accessTokenValidFor: Math.max(0, Math.floor((saved.expires_at ?? 0) - now() / 1e3))
  };
}
function logoutEntra(url, { store = fileStore() } = {}) {
  return store.remove(url);
}

// src/cli.js
import os8 from "node:os";
import { readFile as readFile17 } from "node:fs/promises";
import path20 from "node:path";
import readline3 from "node:readline";

// src/checks.js
var import_yaml3 = __toESM(require_dist(), 1);
import path4 from "node:path";

// src/agents.js
var import_yaml2 = __toESM(require_dist(), 1);
import path3 from "node:path";

// src/discovery.js
var import_yaml = __toESM(require_dist(), 1);
import { createHash } from "node:crypto";
import { access, readdir, readFile as readFile2 } from "node:fs/promises";
import os2 from "node:os";
import path2 from "node:path";
var IGNORED_DIRECTORIES = /* @__PURE__ */ new Set([
  ".git",
  ".next",
  ".open-next",
  ".wrangler",
  ".agentplaybooks",
  ".tmp",
  "node_modules",
  "dist",
  "build",
  "coverage",
  "vendor"
]);
var INSTRUCTION_FILES = /* @__PURE__ */ new Set([
  "AGENTS.md",
  "AGENTS.override.md",
  "CLAUDE.md",
  "GEMINI.md",
  ".cursorrules",
  "copilot-instructions.md",
  // Hermes Agent's project context file. It takes priority over AGENTS.md in
  // Hermes, so it has to be visible to doctor and to the adapters.
  ".hermes.md",
  "HERMES.md"
]);
var MCP_JSON_FILES = /* @__PURE__ */ new Set([
  ".mcp.json",
  "mcp.json",
  "claude_desktop_config.json"
]);
var VENDORED_DIRECTORIES = /* @__PURE__ */ new Set([
  "plugins",
  "extensions",
  "marketplaces",
  "projects",
  "sessions",
  "session-env",
  "shell-snapshots",
  "snapshots",
  "history",
  "backups",
  "logs",
  "cache",
  "caches",
  "tasks",
  "telemetry",
  "ide",
  "ai-tracking",
  "sandboxes",
  "bootstrap-cache",
  "hermes-agent",
  "audio_cache",
  "image_cache"
]);
var MAX_FILES = 2e4;
var MAX_TEXT_BYTES = 2 * 1024 * 1024;
var PERMISSION_CODES = /* @__PURE__ */ new Set(["EPERM", "EACCES"]);
function isPermissionError(error) {
  return PERMISSION_CODES.has(error?.code);
}
function digest(value) {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}
function normalizePath(value) {
  return value.split(path2.sep).join("/");
}
function platformFor(relativePath) {
  const normalized = `/${normalizePath(relativePath).toLowerCase()}`;
  const base = path2.basename(relativePath).toLowerCase();
  if (normalized.includes("/.codex/")) return "codex";
  if (base.startsWith("agents.")) return "portable";
  if (normalized.includes("/.claude/") || base === "claude.md" || base === "claude_desktop_config.json" || base === ".mcp.json") return "claude";
  if (normalized.includes("/.cursor/") || base === ".cursorrules") return "cursor";
  if (normalized.includes("/.github/") || base === "copilot-instructions.md") return "copilot";
  if (normalized.includes("/.gemini/") || base === "gemini.md") return "gemini";
  if (normalized.includes("/.hermes/") || base === ".hermes.md" || base === "hermes.md") return "hermes";
  if (normalized.includes("/.agents/")) return "portable";
  return "generic";
}
function isMcpConfig(relativePath) {
  const normalized = normalizePath(relativePath).toLowerCase();
  const base = path2.basename(relativePath).toLowerCase();
  return MCP_JSON_FILES.has(base) || normalized === ".cursor/mcp.json" || normalized.endsWith("/.cursor/mcp.json") || normalized === ".vscode/mcp.json" || normalized.endsWith("/.vscode/mcp.json") || normalized === ".gemini/settings.json" || normalized.endsWith("/.gemini/settings.json") || normalized === ".codex/config.toml" || normalized.endsWith("/.codex/config.toml") || normalized === ".hermes/config.yaml" || normalized.endsWith("/.hermes/config.yaml");
}
function isAgentDefinition(relativePath) {
  const normalized = normalizePath(relativePath).toLowerCase();
  return /(^|\/)\.(?:claude|cursor|gemini|agents)\/agents\/[^/]+\.md$/.test(normalized) || /(^|\/)\.github\/agents\/[^/]+\.md$/.test(normalized) || /(^|\/)\.codex\/agents\/[^/]+\.toml$/.test(normalized);
}
async function walk(root, ignored = IGNORED_DIRECTORIES, listDir = readdir) {
  const files = [];
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    let entries;
    try {
      entries = await listDir(current, { withFileTypes: true });
    } catch (error) {
      if (isPermissionError(error)) continue;
      throw error;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const absolute = path2.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!ignored.has(entry.name)) queue.push(absolute);
        continue;
      }
      if (!entry.isFile()) continue;
      files.push(absolute);
      if (files.length > MAX_FILES) {
        throw new Error(`Scan stopped after ${MAX_FILES} files. Narrow the target directory.`);
      }
    }
  }
  return files;
}
function normalizeText(value) {
  return value.replace(/\r\n/g, "\n");
}
async function readText(absolutePath) {
  const buffer = await readFile2(absolutePath);
  if (buffer.byteLength > MAX_TEXT_BYTES) return null;
  return normalizeText(buffer.toString("utf8"));
}
async function readSkillTree(skillFile, allFiles) {
  const directory = path2.dirname(skillFile);
  const members = allFiles.filter((file) => {
    const relative = path2.relative(directory, file);
    return relative && relative !== ".." && !relative.startsWith(`..${path2.sep}`) && !path2.isAbsolute(relative);
  }).sort((a, b) => normalizePath(path2.relative(directory, a)).localeCompare(normalizePath(path2.relative(directory, b))));
  const hash = createHash("sha256");
  const bundled = [];
  for (const file of members) {
    const relative = normalizePath(path2.relative(directory, file));
    const buffer = await readFile2(file);
    hash.update(relative);
    hash.update("\0");
    const isText = buffer.byteLength <= MAX_TEXT_BYTES && !buffer.includes(0);
    if (isText) hash.update(normalizeText(buffer.toString("utf8")));
    else hash.update(buffer);
    hash.update("\0");
    if (isText && path2.basename(file) !== "SKILL.md") bundled.push({ path: relative, content: normalizeText(buffer.toString("utf8")) });
  }
  return { treeDigest: `sha256:${hash.digest("hex")}`, bundled };
}
async function readTextIfExists(absolutePath) {
  try {
    return await readText(absolutePath);
  } catch {
    return null;
  }
}
async function discover(root, { extraMcpPaths = [], agentPlatform = null, skipVendored = false, readdir: listDir } = {}) {
  const absoluteRoot = path2.resolve(root);
  const ignored = skipVendored ? /* @__PURE__ */ new Set([...IGNORED_DIRECTORIES, ...VENDORED_DIRECTORIES]) : IGNORED_DIRECTORIES;
  const files = await walk(absoluteRoot, ignored, listDir);
  const inventory = {
    root: absoluteRoot,
    instructions: [],
    skills: [],
    agents: [],
    mcpConfigs: []
  };
  for (const absolutePath of files) {
    const relativePath = normalizePath(path2.relative(absoluteRoot, absolutePath));
    const base = path2.basename(absolutePath);
    const isSkill = base === "SKILL.md";
    const rootAgentExtension = agentPlatform === "codex" ? "toml" : "md";
    const rootAgent = agentPlatform && new RegExp(`^agents/[^/]+\\.${rootAgentExtension}$`, "i").test(relativePath);
    const isAgent = isAgentDefinition(relativePath) || rootAgent;
    const isInstruction = INSTRUCTION_FILES.has(base);
    const isMcp = isMcpConfig(relativePath) || extraMcpPaths.includes(relativePath);
    if (!isSkill && !isAgent && !isInstruction && !isMcp) continue;
    const content = await readText(absolutePath);
    if (content === null) continue;
    const item = {
      source: relativePath,
      absolutePath,
      platform: platformFor(relativePath),
      digest: digest(content),
      content
    };
    if (isSkill) Object.assign(item, await readSkillTree(absolutePath, files));
    if (isSkill) inventory.skills.push(item);
    if (isAgent) inventory.agents.push(item);
    if (isInstruction) inventory.instructions.push(item);
    if (isMcp) inventory.mcpConfigs.push(item);
  }
  const configuredPlatforms = new Set([
    ...inventory.instructions,
    ...inventory.skills,
    ...inventory.agents
  ].map((item) => item.platform));
  for (const config of inventory.mcpConfigs.filter((item) => item.source === ".mcp.json")) {
    const claude = configuredPlatforms.has("claude");
    const copilot = configuredPlatforms.has("copilot");
    if (claude && copilot) config.platform = "shared-mcp";
    else if (copilot) config.platform = "copilot";
  }
  return inventory;
}
function hermesProfileCandidates({ homedir = os2.homedir(), env = process.env, platform = process.platform } = {}) {
  const override = typeof env.HERMES_HOME === "string" ? env.HERMES_HOME.trim() : "";
  if (override.length > 0) return [{ directory: path2.resolve(override), display: "$HERMES_HOME" }];
  const candidates = [];
  if (platform === "win32" && typeof env.LOCALAPPDATA === "string" && env.LOCALAPPDATA.length > 0) {
    candidates.push({ directory: path2.join(env.LOCALAPPDATA, "hermes"), display: "%LOCALAPPDATA%/hermes" });
  }
  candidates.push({ directory: path2.join(homedir, ".hermes"), display: "~/.hermes" });
  return candidates;
}
async function hermesProfile(options = {}) {
  const env = options.hermesHome ? { ...options.env ?? process.env, HERMES_HOME: options.hermesHome } : options.env;
  const home = await hermesHome({ ...options, env });
  const named = typeof options.profile === "string" ? options.profile.trim().toLowerCase() : "";
  if (named.length === 0) return home;
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(named)) {
    throw new Error("Invalid Hermes profile name; use 1\u201364 letters, digits, underscores or hyphens.");
  }
  const nested = path2.basename(path2.dirname(home.directory)) === "profiles";
  const root = nested ? path2.dirname(path2.dirname(home.directory)) : home.directory;
  const display = nested ? `${home.display}/../..` : home.display;
  if (named === "default") return { directory: root, display };
  return {
    directory: path2.join(root, "profiles", named),
    display: `${display}/profiles/${named}`
  };
}
async function hermesHome(options = {}) {
  const candidates = hermesProfileCandidates(options);
  for (const candidate of candidates) {
    try {
      await access(path2.join(candidate.directory, "config.yaml"));
      return candidate;
    } catch {
      continue;
    }
  }
  for (const candidate of candidates) {
    try {
      await access(candidate.directory);
      return candidate;
    } catch {
      continue;
    }
  }
  return candidates[0];
}
function expandConfiguredPath(value, { homedir = os2.homedir(), env = process.env } = {}) {
  const substituted = String(value).replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
    (whole, name) => typeof env[name] === "string" ? env[name] : whole
  );
  if (substituted === "~") return homedir;
  if (substituted.startsWith("~/") || substituted.startsWith("~\\")) {
    return path2.join(homedir, substituted.slice(2));
  }
  return substituted;
}
function hermesExternalSkillDirs(configContent, { homedir, env } = {}) {
  if (typeof configContent !== "string") return [];
  const document = (0, import_yaml.parseDocument)(configContent, { strict: false });
  if (document.errors.length > 0 || !(0, import_yaml.isMap)(document.contents)) return [];
  const configured = document.getIn(["skills", "external_dirs"], true);
  const list = typeof configured?.toJSON === "function" ? configured.toJSON() : configured;
  if (!Array.isArray(list)) return [];
  return list.filter((entry) => typeof entry === "string" && entry.trim().length > 0).map((entry) => expandConfiguredPath(entry, { homedir, env }));
}
async function hermesBundledSkillNames(profileDirectory) {
  const manifest = await readTextIfExists(path2.join(profileDirectory, "skills", ".bundled_manifest"));
  if (manifest === null) return /* @__PURE__ */ new Set();
  return new Set(
    manifest.split("\n").map((line) => line.split(":")[0].trim()).filter((name) => name.length > 0)
  );
}
var VENDOR_SKILL_DIRECTORIES = [".cursor/skills-cursor/"];
function isVendorSkill(source, bundledNames) {
  if (VENDOR_SKILL_DIRECTORIES.some((directory) => source.startsWith(directory))) return true;
  return bundledNames.has(path2.basename(path2.dirname(source)));
}
async function discoverGlobal({
  homedir = os2.homedir(),
  env = process.env,
  platform = process.platform,
  includeVendored = false
} = {}) {
  const profile = await hermesProfile({ homedir, env, platform });
  const roots = [
    { directory: path2.join(homedir, ".codex"), label: ".codex", platform: "codex" },
    { directory: path2.join(homedir, ".claude"), label: ".claude", platform: "claude" },
    { directory: path2.join(homedir, ".cursor"), label: ".cursor", platform: "cursor" },
    { directory: path2.join(homedir, ".gemini"), label: ".gemini", platform: "gemini" },
    // The profile config holds Hermes' MCP servers; it is scanned as its own
    // root, so the name it is recognized by is relative to that root.
    { directory: profile.directory, label: profile.display, platform: "hermes", extraMcpPaths: ["config.yaml"] },
    { directory: path2.join(homedir, ".agents"), label: ".agents", platform: "portable" }
  ];
  for (const directory of hermesExternalSkillDirs(
    await readTextIfExists(path2.join(profile.directory, "config.yaml")),
    { homedir, env }
  )) {
    if (roots.some((entry) => entry.directory === directory)) continue;
    roots.push({ directory, label: normalizePath(directory), platform: "hermes" });
  }
  const bundled = includeVendored ? /* @__PURE__ */ new Set() : await hermesBundledSkillNames(profile.directory);
  const combined = { root: homedir, instructions: [], skills: [], agents: [], mcpConfigs: [] };
  for (const entry of roots) {
    try {
      await access(entry.directory);
    } catch {
      continue;
    }
    const inventory = await discover(entry.directory, {
      extraMcpPaths: entry.extraMcpPaths,
      agentPlatform: entry.platform,
      skipVendored: true
    });
    for (const key of ["instructions", "skills", "agents", "mcpConfigs"]) {
      for (const item of inventory[key]) {
        const source = `${entry.label}/${item.source}`;
        if (key === "skills" && !includeVendored && isVendorSkill(source, bundled)) continue;
        combined[key].push({ ...item, source, platform: entry.platform });
      }
    }
  }
  return combined;
}

// src/agents.js
var SAFE_AGENT_NAME = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
var COMMON_FIELDS = /* @__PURE__ */ new Set(["name", "description", "tools", "model", "extensions"]);
var TOOL_SCOPE_MARKER = "\n\n[AgentPlaybooks tool scope]\nUse only these tools: ";
function toolsFrom(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  if (typeof value === "string") return value.split(",").map((item) => item.trim()).filter(Boolean);
  return [];
}
function semanticDigest(agent) {
  return digest(JSON.stringify({
    name: agent.name,
    description: agent.description,
    prompt: agent.prompt,
    tools: agent.tools,
    model: agent.model ?? null
  }));
}
function markdownAgent(item) {
  const match = item.content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { valid: false, values: {}, prompt: item.content };
  const document = (0, import_yaml2.parseDocument)(match[1], { strict: true, uniqueKeys: true });
  if (document.errors.length > 0 || !(0, import_yaml2.isMap)(document.contents)) {
    return { valid: false, values: {}, prompt: item.content.slice(match[0].length) };
  }
  const values = document.toJS();
  return {
    valid: values && typeof values === "object" && !Array.isArray(values),
    values: values ?? {},
    prompt: item.content.slice(match[0].length)
  };
}
function tomlValue(content, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const multiline = content.match(new RegExp(`^${escaped}\\s*=\\s*"""([\\s\\S]*?)"""`, "m"));
  if (multiline) return multiline[1];
  const line = content.match(new RegExp(`^${escaped}\\s*=\\s*("(?:\\\\.|[^"\\\\])*")\\s*$`, "m"));
  if (!line) return void 0;
  try {
    return JSON.parse(line[1]);
  } catch {
    return void 0;
  }
}
function codexAgent(item) {
  let prompt = tomlValue(item.content, "developer_instructions") ?? "";
  let tools = [];
  const marker = prompt.lastIndexOf(TOOL_SCOPE_MARKER);
  if (marker !== -1) {
    tools = prompt.slice(marker + TOOL_SCOPE_MARKER.length).split(",").map((value) => value.trim()).filter(Boolean);
    prompt = prompt.slice(0, marker);
  }
  const values = {
    name: tomlValue(item.content, "name"),
    description: tomlValue(item.content, "description"),
    model: tomlValue(item.content, "model"),
    tools
  };
  for (const key of ["model_reasoning_effort", "sandbox_mode", "approval_policy"]) {
    const value = tomlValue(item.content, key);
    if (value !== void 0) values[key] = value;
  }
  return {
    valid: Boolean(tomlValue(item.content, "name") && tomlValue(item.content, "description") && prompt),
    values,
    prompt
  };
}
function parseAgentDefinition(item) {
  const parsed = item.source.toLowerCase().endsWith(".toml") ? codexAgent(item) : markdownAgent(item);
  const filename = path3.basename(item.source);
  const fallbackName = filename.toLowerCase().endsWith(".agent.md") ? filename.slice(0, -".agent.md".length) : path3.basename(filename, path3.extname(filename));
  const name = typeof parsed.values.name === "string" && parsed.values.name.length > 0 ? parsed.values.name : fallbackName;
  const description = typeof parsed.values.description === "string" ? parsed.values.description : "";
  const model = typeof parsed.values.model === "string" && parsed.values.model.length > 0 ? parsed.values.model : void 0;
  const extras = Object.fromEntries(Object.entries(parsed.values).filter(([key]) => !COMMON_FIELDS.has(key)));
  const declaredExtensions = parsed.values.extensions && typeof parsed.values.extensions === "object" && !Array.isArray(parsed.values.extensions) ? parsed.values.extensions : {};
  const extensions = {
    ...declaredExtensions,
    ...Object.keys(extras).length > 0 ? { [item.platform]: extras } : {}
  };
  const agent = {
    ...item,
    valid: parsed.valid,
    name,
    description,
    prompt: normalizeText(parsed.prompt).replace(/^\n/, ""),
    tools: toolsFrom(parsed.values.tools),
    ...model ? { model } : {},
    ...Object.keys(extensions).length > 0 ? { extensions } : {}
  };
  agent.digest = semanticDigest(agent);
  return agent;
}
function frontmatterFor(agent, target) {
  const targetFields = agent.extensions?.[target];
  const extraFields = targetFields && typeof targetFields === "object" && !Array.isArray(targetFields) ? Object.fromEntries(Object.entries(targetFields).filter(([key]) => !COMMON_FIELDS.has(key))) : {};
  const values = {
    ...extraFields,
    name: agent.name,
    description: agent.description
  };
  if (agent.tools.length > 0) values.tools = target === "claude" ? agent.tools.join(", ") : agent.tools;
  if (agent.model) values.model = agent.model;
  return (0, import_yaml2.stringify)(values, { lineWidth: 0 }).trimEnd();
}
function serializeAgent(agent, target) {
  const prompt = agent.prompt.endsWith("\n") ? agent.prompt : `${agent.prompt}
`;
  if (target === "codex") {
    const scopedPrompt = agent.tools.length > 0 ? `${prompt.replace(/\s*$/, "")}${TOOL_SCOPE_MARKER}${agent.tools.join(", ")}` : prompt.replace(/\s*$/, "");
    const lines = [
      `name = ${JSON.stringify(agent.name)}`,
      `description = ${JSON.stringify(agent.description)}`,
      `developer_instructions = ${JSON.stringify(scopedPrompt)}`
    ];
    if (agent.model) lines.push(`model = ${JSON.stringify(agent.model)}`);
    for (const key of ["model_reasoning_effort", "sandbox_mode", "approval_policy"]) {
      const value = agent.extensions?.codex?.[key];
      if (typeof value === "string") lines.push(`${key} = ${JSON.stringify(value)}`);
    }
    return `${lines.join("\n")}
`;
  }
  return `---
${frontmatterFor(agent, target)}
---
${prompt}`;
}
function portableAgentContent(agent) {
  const values = {
    name: agent.name,
    description: agent.description,
    ...agent.tools.length > 0 ? { tools: agent.tools } : {},
    ...agent.model ? { model: agent.model } : {},
    ...agent.extensions ? { extensions: agent.extensions } : {}
  };
  const prompt = agent.prompt.endsWith("\n") ? agent.prompt : `${agent.prompt}
`;
  return `---
${(0, import_yaml2.stringify)(values, { lineWidth: 0 }).trimEnd()}
---
${prompt}`;
}

// src/checks.js
var SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var PLACEHOLDER_PATTERN = /^(?:\$\{|\$[A-Za-z_]|\{\{|<|your[_-]|example|changeme|replace[_-]|env:|vault:|secret:|process\.env|import\.meta\.env|os\.environ|os\.getenv|System\.getenv|Deno\.env|getenv\(|ENV\[)/i;
var CREDENTIAL_PATTERNS = [
  /\bsk-[a-zA-Z0-9_-]{20,}\b/,
  /\bgh[pousr]_[a-zA-Z0-9]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  // The keyword can be part of a longer name — a `X-MSSQL-Password-B64` header is
  // exactly as much of a leak as a `password` field, and matching only the bare
  // word missed it.
  /(?:api[_-]?key|access[_-]?token|auth[_-]?token|password|passwd|client[_-]?secret)[A-Za-z0-9_-]*["']?\s*[=:]\s*["']?([^\s,"'}]+)/i
];
function finding(severity, code, message, source, details = {}) {
  return { severity, code, message, source: normalizePath(source), ...details };
}
function groupBy(items, keyFor) {
  const groups = /* @__PURE__ */ new Map();
  for (const item of items) {
    const key = keyFor(item);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return groups;
}
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { values: {}, valid: false, body: content };
  const document = (0, import_yaml3.parseDocument)(match[1], { strict: true, uniqueKeys: true });
  if (document.errors.length > 0 || !(0, import_yaml3.isMap)(document.contents)) {
    return { values: {}, valid: false, body: content.slice(match[0].length) };
  }
  const values = document.toJS();
  return {
    values: values && typeof values === "object" && !Array.isArray(values) ? values : {},
    valid: true,
    body: content.slice(match[0].length)
  };
}
var DEMONSTRATION_PROVIDERS = /* @__PURE__ */ new Set(["youtube", "hf_dataset", "url"]);
var SHA256_HEX = /^[0-9a-f]{64}$/;
function skillDemonstrations(values) {
  const raw = values?.demonstrations;
  if (raw === void 0 || raw === null) return { demonstrations: [], invalid: false };
  const list = Array.isArray(raw) ? raw : [raw];
  const demonstrations = [];
  let invalid = false;
  for (const entry of list) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      invalid = true;
      continue;
    }
    const { provider, ref } = entry;
    if (!DEMONSTRATION_PROVIDERS.has(provider) || typeof ref !== "string" || ref.trim().length === 0) {
      invalid = true;
      continue;
    }
    let sha2562;
    if (entry.sha256 !== void 0 && entry.sha256 !== null) {
      sha2562 = typeof entry.sha256 === "string" ? entry.sha256.trim().toLowerCase() : "";
      if (provider !== "url" || !SHA256_HEX.test(sha2562)) {
        invalid = true;
        continue;
      }
    }
    demonstrations.push({
      provider,
      ref: ref.trim(),
      // The same defaults the hosted playbook applies, so a manifest built here
      // and one built there describe the same playbook.
      fidelity: typeof entry.fidelity === "string" ? entry.fidelity : provider === "hf_dataset" ? "sensorimotor" : "video",
      role: typeof entry.role === "string" ? entry.role : "demonstration",
      ...sha2562 ? { sha256: sha2562 } : {}
    });
  }
  return { demonstrations, invalid };
}
function credentialLines(content) {
  const results = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    for (const pattern of CREDENTIAL_PATTERNS) {
      const match = line.match(pattern);
      if (!match) continue;
      const candidate = match[1] ?? match[0];
      if (!PLACEHOLDER_PATTERN.test(candidate.trim())) results.push(index + 1);
      break;
    }
  }
  return [...new Set(results)];
}
function findMcpCollections(value, collections = []) {
  if (!value || typeof value !== "object") return collections;
  if (!Array.isArray(value) && value.mcpServers && typeof value.mcpServers === "object") {
    collections.push(value.mcpServers);
  }
  for (const child of Object.values(value)) findMcpCollections(child, collections);
  return collections;
}
function transportFor(server) {
  if (typeof server?.url === "string") return server.url.includes("/sse") ? "sse" : "http";
  if (typeof server?.command === "string") return "stdio";
  return "unknown";
}
function parseTomlServers(content) {
  const servers = [];
  const sectionPattern = /^\[mcp_servers\.([A-Za-z0-9_-]+)(\.env)?\]\s*$/gm;
  const matches = [...content.matchAll(sectionPattern)];
  const byName = /* @__PURE__ */ new Map();
  for (const [index, match] of matches.entries()) {
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? content.length;
    const block = content.slice(start, end);
    const definition = byName.get(match[1]) ?? {};
    byName.set(match[1], definition);
    if (match[2]) {
      const env = {};
      for (const line of block.matchAll(/^([A-Za-z0-9_]+)\s*=\s*["']([^"']*)["']\s*$/gm)) {
        env[line[1]] = line[2];
      }
      if (Object.keys(env).length) definition.env = env;
      continue;
    }
    const url = block.match(/^url\s*=\s*["']([^"']+)["']/m)?.[1];
    const command = block.match(/^command\s*=\s*["']([^"']+)["']/m)?.[1];
    const argsSource = block.match(/^args\s*=\s*\[([^\]]*)\]/m)?.[1];
    if (url !== void 0) definition.url = url;
    if (command !== void 0) definition.command = command;
    if (argsSource !== void 0) {
      definition.args = [...argsSource.matchAll(/["']([^"']*)["']/g)].map((item) => item[1]);
    }
  }
  for (const [name, definition] of byName) {
    servers.push({
      name,
      definition,
      transport: definition.url ? definition.url.includes("/sse") ? "sse" : "http" : definition.command ? "stdio" : "unknown"
    });
  }
  return servers;
}
function parseYamlServers(content) {
  const document = (0, import_yaml3.parseDocument)(content, { strict: false });
  if (document.errors.length > 0) return null;
  if (document.contents === null) return [];
  if (!(0, import_yaml3.isMap)(document.contents)) return null;
  const collection = document.getIn(["mcp_servers"], true);
  const servers = typeof collection?.toJSON === "function" ? collection.toJSON() : collection;
  if (servers === void 0 || servers === null) return [];
  if (typeof servers !== "object" || Array.isArray(servers)) return null;
  return Object.entries(servers).map(([name, definition]) => ({
    name,
    definition,
    transport: transportFor(definition)
  }));
}
function analyze(inventory) {
  const findings = [];
  const skills = [];
  const agents = [];
  const mcpServers = [];
  for (const instruction of inventory.instructions) {
    const lines = credentialLines(instruction.content);
    if (lines.length) {
      findings.push(finding("critical", "secret.hardcoded", "Possible hard-coded credential found in agent instructions; only line numbers are reported.", instruction.source, { lines }));
    }
  }
  for (const skill of inventory.skills) {
    const frontmatter = parseFrontmatter(skill.content);
    const parentName = path4.basename(path4.dirname(skill.source));
    const name = typeof frontmatter.values.name === "string" ? frontmatter.values.name : parentName;
    const description = typeof frontmatter.values.description === "string" ? frontmatter.values.description : "";
    const { demonstrations, invalid: demonstrationsInvalid } = skillDemonstrations(frontmatter.values);
    skills.push({ ...skill, name, description, demonstrations });
    if (demonstrationsInvalid) {
      findings.push(finding("high", "skill.demonstrations.invalid", "Each demonstration needs a provider of youtube, hf_dataset, or url, and a ref; a sha256 is 64 hex characters and only on a url reference.", skill.source));
    }
    if (!frontmatter.valid) {
      findings.push(finding("high", "skill.frontmatter.invalid", "SKILL.md must start with valid YAML frontmatter.", skill.source));
    }
    if (typeof frontmatter.values.name !== "string" || frontmatter.values.name.length === 0) {
      findings.push(finding("high", "skill.name.missing", "Skill frontmatter is missing the required name field.", skill.source));
    } else if (!SKILL_NAME_PATTERN.test(frontmatter.values.name) || frontmatter.values.name.length > 64) {
      findings.push(finding("high", "skill.name.invalid", "Skill name must be lowercase kebab-case and no longer than 64 characters.", skill.source));
    }
    if (!description) {
      findings.push(finding("high", "skill.description.missing", "Skill frontmatter is missing the required description field.", skill.source));
    } else if (description.length > 1024) {
      findings.push(finding("high", "skill.description.long", "Skill description exceeds 1024 characters.", skill.source));
    }
    if (frontmatter.values.name && frontmatter.values.name !== parentName) {
      findings.push(finding("high", "skill.directory.mismatch", `Skill name must match its parent directory (${parentName}).`, skill.source));
    }
    if (frontmatter.values.license !== void 0 && typeof frontmatter.values.license !== "string") {
      findings.push(finding("high", "skill.license.invalid", "Skill license must be a string when provided.", skill.source));
    }
    if (frontmatter.values.compatibility !== void 0) {
      if (typeof frontmatter.values.compatibility !== "string" || frontmatter.values.compatibility.length === 0 || frontmatter.values.compatibility.length > 500) {
        findings.push(finding("high", "skill.compatibility.invalid", "Skill compatibility must be a non-empty string no longer than 500 characters.", skill.source));
      }
    }
    if (frontmatter.values.metadata !== void 0) {
      const metadata = frontmatter.values.metadata;
      const isMapping = metadata && typeof metadata === "object" && !Array.isArray(metadata);
      const values = isMapping ? Object.values(metadata) : [];
      const namespaced = values.filter((value) => value !== null && typeof value === "object");
      if (!isMapping) {
        findings.push(finding("high", "skill.metadata.invalid", "Skill metadata must map string keys to string values.", skill.source));
      } else if (!values.every((value) => typeof value === "string" || namespaced.includes(value))) {
        findings.push(finding("high", "skill.metadata.invalid", "Skill metadata must map string keys to string values.", skill.source));
      } else if (namespaced.length > 0) {
        findings.push(finding("low", "skill.metadata.nested", "Skill metadata nests a client-specific section. The Agent Skills spec asks for string values, so clients that do not know this extension will ignore it.", skill.source));
      }
    }
    if (frontmatter.values["allowed-tools"] !== void 0 && typeof frontmatter.values["allowed-tools"] !== "string") {
      findings.push(finding("high", "skill.allowed-tools.invalid", "Skill allowed-tools must be a space-delimited string when provided.", skill.source));
    }
    if (frontmatter.body.split(/\r?\n/).length > 500) {
      findings.push(finding("low", "skill.body.long", "SKILL.md exceeds the recommended 500-line limit; move detailed material into references.", skill.source));
    }
    const lines = credentialLines(skill.content);
    if (lines.length) {
      findings.push(finding("critical", "secret.hardcoded", "Possible hard-coded credential found; only line numbers are reported.", skill.source, { lines }));
    }
  }
  for (const source of inventory.agents ?? []) {
    const agent = parseAgentDefinition(source);
    agents.push(agent);
    if (!agent.valid) {
      findings.push(finding("high", "agent.definition.invalid", "Custom agent must use valid YAML frontmatter (or Codex TOML) with name, description, and a prompt.", source.source));
    }
    if (!SAFE_AGENT_NAME.test(agent.name)) {
      findings.push(finding("high", "agent.name.invalid", "Agent name must be safe lowercase kebab-case and no longer than 64 characters.", source.source));
    }
    if (!agent.description) {
      findings.push(finding("high", "agent.description.missing", "Custom agent is missing the required description.", source.source));
    }
    if (!agent.prompt.trim()) {
      findings.push(finding("high", "agent.prompt.missing", "Custom agent has no system prompt.", source.source));
    }
    const lines = credentialLines(source.content);
    if (lines.length) {
      findings.push(finding("critical", "secret.hardcoded", "Possible hard-coded credential found in a custom agent; only line numbers are reported.", source.source, { lines }));
    }
  }
  for (const config of inventory.mcpConfigs) {
    const lines = credentialLines(config.content);
    if (lines.length) {
      findings.push(finding("critical", "secret.hardcoded", "Possible hard-coded credential found in agent configuration; only line numbers are reported.", config.source, { lines }));
    }
    let parsedServers = [];
    if (config.source.toLowerCase().endsWith(".toml")) {
      parsedServers = parseTomlServers(config.content);
    } else if (/\.ya?ml$/.test(config.source.toLowerCase())) {
      parsedServers = parseYamlServers(config.content);
      if (parsedServers === null) {
        findings.push(finding("high", "mcp.config.invalid-yaml", "MCP configuration is not a YAML mapping with an 'mcp_servers' section.", config.source));
        continue;
      }
    } else {
      try {
        const parsed = JSON.parse(config.content);
        parsedServers = findMcpCollections(parsed).flatMap((collection) => Object.entries(collection).map(([name, definition]) => ({
          name,
          definition,
          transport: transportFor(definition)
        })));
      } catch {
        findings.push(finding("high", "mcp.config.invalid-json", "MCP configuration is not valid JSON.", config.source));
        continue;
      }
    }
    for (const server of parsedServers) {
      const serverDigest = digest(JSON.stringify(server.definition));
      mcpServers.push({
        name: server.name,
        source: config.source,
        platform: config.platform,
        transport: server.transport,
        digest: serverDigest,
        // Kept for platform adapters so sync can copy definitions between
        // local configuration files. Never serialized into the manifest.
        definition: server.definition
      });
      if (server.transport === "unknown") {
        findings.push(finding("high", "mcp.transport.missing", `MCP server '${server.name}' has neither a command nor a URL.`, config.source));
      }
      const url = server.definition?.url;
      if (typeof url === "string" && url.startsWith("http://") && !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/.test(url)) {
        findings.push(finding("high", "mcp.url.insecure", `MCP server '${server.name}' uses unencrypted HTTP outside localhost.`, config.source));
      }
    }
  }
  const skillGroups = groupBy(skills, (skill) => skill.name);
  for (const [name, variants] of skillGroups) {
    if (variants.length < 2 || new Set(variants.map((item) => item.treeDigest ?? item.digest)).size < 2) continue;
    findings.push(finding("medium", "skill.drift", `Skill '${name}' has different definitions across discovered locations.`, variants[0].source, {
      relatedSources: variants.map((item) => item.source)
    }));
  }
  const agentGroups = groupBy(agents, (agent) => agent.name);
  for (const [name, variants] of agentGroups) {
    if (variants.length < 2 || new Set(variants.map((item) => item.digest)).size < 2) continue;
    findings.push(finding("medium", "agent.drift", `Custom agent '${name}' has different definitions across platforms.`, variants[0].source, {
      relatedSources: variants.map((item) => item.source)
    }));
  }
  const serverGroups = groupBy(mcpServers, (server) => server.name);
  for (const [name, variants] of serverGroups) {
    if (variants.length < 2 || new Set(variants.map((item) => item.digest)).size < 2) continue;
    findings.push(finding("medium", "mcp.drift", `MCP server '${name}' has different definitions across platforms.`, variants[0].source, {
      relatedSources: variants.map((item) => item.source)
    }));
  }
  const scanned = new Set([
    ...inventory.instructions,
    ...inventory.skills,
    ...inventory.agents ?? [],
    ...inventory.mcpConfigs
  ].map((item) => normalizePath(item.source)));
  for (const skill of inventory.skills) {
    const directory = normalizePath(skill.source).replace(/[^/]*$/, "");
    for (const file of skill.bundled ?? []) {
      const source = `${directory}${file.path}`;
      if (scanned.has(source)) continue;
      scanned.add(source);
      const lines = credentialLines(file.content);
      if (lines.length) {
        findings.push(finding("critical", "secret.hardcoded", "Possible hard-coded credential found in a file bundled with a skill; only line numbers are reported.", source, { lines }));
      }
    }
  }
  const penalty = findings.reduce((total, item) => total + ({ critical: 25, high: 10, medium: 4, low: 1 }[item.severity] ?? 0), 0);
  const score = Math.max(0, 100 - penalty);
  const severityRank = { critical: 0, high: 1, medium: 2, low: 3 };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.source.localeCompare(b.source));
  return {
    score,
    findings,
    inventory: {
      root: inventory.root,
      instructions: inventory.instructions,
      skills,
      agents,
      mcpConfigs: inventory.mcpConfigs,
      mcpServers
    }
  };
}

// src/ros2.js
import { readdir as readdir2, readFile as readFile3, stat } from "node:fs/promises";
import path5 from "node:path";
var SKIP = /* @__PURE__ */ new Set([".git", ".tmp", ".agentplaybooks", "node_modules", "build", "install", "log", "dist", ".venv"]);
async function inspectRos2(root) {
  const packages = [], launches = [], findings = [];
  const pending = [root];
  let visited = 0;
  while (pending.length) {
    const directory = pending.pop();
    for (const entry of await readdir2(directory, { withFileTypes: true })) {
      if (++visited > 2e4) throw new Error("ROS 2 scan limit reached; choose a smaller workspace.");
      if (entry.isSymbolicLink()) continue;
      const absolute = path5.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) pending.push(absolute);
        continue;
      }
      if (!entry.isFile()) continue;
      const source = path5.relative(root, absolute).split(path5.sep).join("/");
      if (/\.launch\.(py|xml|yaml|yml)$/.test(entry.name)) launches.push(source);
      if (entry.name !== "package.xml") continue;
      if ((await stat(absolute)).size > 2097152) {
        findings.push({ source, severity: "high", code: "ros2.package.too-large", message: "Package metadata exceeds the scan limit." });
        continue;
      }
      const xml = (await readFile3(absolute, "utf8")).replace(/<!--[\s\S]*?-->/g, " ");
      const field = (tag) => new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`).exec(xml)?.[1]?.trim();
      const name = field("name");
      if (!/<package(?:\s[^>]*)?>/.test(xml) || !/<\/package>/.test(xml) || !name || !/^[a-z][a-z0-9_]*$/.test(name)) {
        findings.push({ source, severity: "high", code: "ros2.package.invalid", message: "Expected package.xml with a lowercase ROS package name and a package root element." });
        continue;
      }
      packages.push({ name, source, ...field("version") ? { version: field("version") } : {} });
      for (const required of ["version", "license", "maintainer"]) {
        if (!field(required)) findings.push({ source, severity: "medium", code: `ros2.package.missing-${required}`, message: `ROS package metadata is missing ${required}.` });
      }
    }
  }
  const names = /* @__PURE__ */ new Set();
  for (const pkg of packages) {
    if (names.has(pkg.name)) findings.push({ source: pkg.source, severity: "high", code: "ros2.package.duplicate", message: `Duplicate ROS package name: ${pkg.name}.` });
    names.add(pkg.name);
  }
  try {
    const manifest = JSON.parse(await readFile3(path5.join(root, "agentplaybook.json"), "utf8"));
    const robot = manifest.spec?.targets?.some((target) => target.type === "ros2" && target.enabled);
    if (robot && manifest.spec?.policies?.physicalActions === "allowlist" && manifest.spec?.policies?.emergencyStopRequired !== true) {
      findings.push({ source: "agentplaybook.json", severity: "high", code: "ros2.policy.emergency-stop-missing", message: "A ROS 2 target that declares physical actions must declare an emergency-stop requirement. Runtime enforcement still needs to be verified separately." });
    }
  } catch (error) {
    if (error.code !== "ENOENT") findings.push({ source: "agentplaybook.json", severity: "high", code: "ros2.manifest.invalid", message: "Cannot inspect the robot policy because the playbook manifest is invalid." });
  }
  return {
    packages: packages.sort((a, b) => a.source.localeCompare(b.source)),
    launchFiles: launches.sort(),
    runtimeChecked: false,
    findings,
    limitations: ["Offline structural inventory only; dependencies, ROS graph, QoS, simulator behavior, physical limits and emergency-stop operation are not verified."]
  };
}

// src/doctor.js
var PLATFORM_LABELS = {
  claude: "Claude",
  cursor: "Cursor",
  codex: "Codex",
  copilot: "Copilot",
  gemini: "Gemini",
  hermes: "Hermes"
};
var NAMED_PLATFORMS = new Set(Object.keys(PLATFORM_LABELS));
var REPORTED_ABSENCES = ["claude", "cursor"];
async function runDoctor(target, options) {
  const inventory = await discover(target, options);
  const report = analyze(inventory);
  if (options?.robotics) {
    report.robotics = await inspectRos2(inventory.root);
    report.findings.push(...report.robotics.findings);
    report.score = Math.max(0, report.score - report.robotics.findings.reduce((sum, item) => sum + ({ high: 10, medium: 4, low: 1 }[item.severity] ?? 0), 0));
  }
  return report;
}
async function runGlobalDoctor(options = {}) {
  return analyze(await discoverGlobal(options));
}
function platformPresence(inventory) {
  const found = /* @__PURE__ */ new Set();
  for (const collection of [inventory.instructions, inventory.skills, inventory.agents, inventory.mcpConfigs, inventory.mcpServers]) {
    for (const item of collection ?? []) {
      if (NAMED_PLATFORMS.has(item.platform)) found.add(item.platform);
    }
  }
  const present = [...found].sort();
  const missing = REPORTED_ABSENCES.filter((id) => !found.has(id));
  return { present, missing };
}
function formatPlatformLine({ present, missing }) {
  const parts = [
    ...present.map((id) => `${PLATFORM_LABELS[id]} present`),
    ...missing.map((id) => `${PLATFORM_LABELS[id]} not present`)
  ];
  return `Platforms: ${parts.join("; ")}.`;
}
function publicReport(report) {
  return {
    version: "1",
    score: report.score,
    summary: {
      instructions: report.inventory.instructions.length,
      skills: report.inventory.skills.length,
      agents: report.inventory.agents.length,
      mcpConfigs: report.inventory.mcpConfigs.length,
      mcpServers: report.inventory.mcpServers.length,
      findings: report.findings.length
    },
    platforms: platformPresence(report.inventory),
    findings: report.findings,
    ...report.robotics ? { robotics: report.robotics } : {}
  };
}
function pushableInventory(report) {
  const { instructions, skills, agents, mcpConfigs } = report.inventory;
  return {
    uploads: [
      { kind: "skill tree", count: skills.length },
      { kind: "custom agent", count: agents?.length ?? 0 },
      { kind: "instruction file", count: instructions.length }
    ].filter((item) => item.count > 0),
    excluded: mcpConfigs.length > 0 ? [{ kind: "MCP client config", count: mcpConfigs.length, why: "carries auth headers" }] : []
  };
}
function printPushable(report) {
  const { uploads, excluded } = pushableInventory(report);
  console.log("");
  if (uploads.length === 0) {
    console.log("A push from here would upload nothing.");
  } else {
    const parts = uploads.map((item) => `${item.count} ${item.kind}${item.count === 1 ? "" : "s"}`);
    console.log(`A push from here would upload ${parts.join(" and ")}.`);
  }
  for (const item of excluded) {
    console.log(`It would not upload ${item.count} ${item.kind}${item.count === 1 ? "" : "s"} \u2014 ${item.why}.`);
  }
  console.log("Run 'agentplaybooks push' to see the plan and be asked before anything is sent.");
}
function printDoctor(report) {
  const counts = report.findings.reduce((result, item) => {
    result[item.severity] = (result[item.severity] ?? 0) + 1;
    return result;
  }, {});
  console.log(`AgentPlaybooks Doctor \u2014 health ${report.score}/100`);
  console.log(`Found ${report.inventory.instructions.length} instruction file(s), ${report.inventory.skills.length} skill(s), ${report.inventory.agents.length} custom agent(s), and ${report.inventory.mcpServers.length} MCP server definition(s).`);
  console.log(formatPlatformLine(platformPresence(report.inventory)));
  console.log(`Findings: ${counts.critical ?? 0} critical, ${counts.high ?? 0} high, ${counts.medium ?? 0} medium, ${counts.low ?? 0} low.`);
  if (report.robotics) {
    console.log(`ROS 2: ${report.robotics.packages.length} package(s), ${report.robotics.launchFiles.length} launch file(s); offline inspection only.`);
    for (const limitation of report.robotics.limitations) console.log(limitation);
  }
  if (report.findings.length === 0) {
    console.log("No findings.");
    printPushable(report);
    return;
  }
  console.log("");
  for (const item of report.findings) {
    const lines = item.lines?.length ? ` (line${item.lines.length > 1 ? "s" : ""} ${item.lines.join(", ")})` : "";
    console.log(`[${item.severity.toUpperCase()}] ${item.code}`);
    console.log(`  ${item.source}${lines}`);
    console.log(`  ${item.message}`);
  }
  printPushable(report);
}

// src/connection.js
import { createHash as createHash2 } from "node:crypto";
function connectionEndpoint(base) {
  const url = new URL(base);
  if (url.username || url.password || url.search || url.hash || !["https:", "http:"].includes(url.protocol) || url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("Connection checks require HTTPS (or localhost HTTP), without credentials or query parameters in the URL.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  if (!url.pathname.endsWith("/api/mcp/manage")) {
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/api/mcp/manage`;
  }
  return url.toString();
}
async function messageFrom(response, id) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("empty-response");
  const decoder = new TextDecoder();
  const sse = response.headers.get("content-type")?.includes("text/event-stream");
  let text = "";
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      text += decoder.decode(value ?? new Uint8Array(), { stream: !done });
      if (text.length > 1048576) throw new Error("response-too-large");
      if (sse) {
        const events = text.split(/\r?\n\r?\n/);
        text = events.pop();
        for (const event of events) {
          const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
          if (!data) continue;
          const message = JSON.parse(data);
          if (message.id === id) return message;
        }
      }
      if (done) break;
    }
    return JSON.parse(text);
  } finally {
    await reader.cancel().catch(() => {
    });
  }
}
async function checkConnection(base, { apiKey, fetchImpl = fetch, timeoutMs = 5e3, profile = true } = {}) {
  const endpoint = connectionEndpoint(base);
  const resource = new URL(endpoint);
  const metadataUrl = `${resource.origin}/.well-known/oauth-protected-resource${resource.pathname}`;
  const report = { endpoint, ok: false, stages: [], nextSteps: [] };
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "X-AgentPlaybooks-API-Version": "1" };
  if (apiKey) headers["X-API-Key"] = apiKey;
  let nextId = 0;
  const fetchAt = (url, options) => fetchImpl(url, { ...options, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  try {
    const response = await fetchAt(metadataUrl, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`http-${response.status}`);
    }
    const metadata = await messageFrom(response, null);
    if (metadata.resource !== endpoint || !Array.isArray(metadata.authorization_servers) || !metadata.authorization_servers.length) {
      throw new Error("invalid-resource-metadata");
    }
    if (!metadata.authorization_servers.every((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      } catch {
        return false;
      }
    })) throw new Error("invalid-authorization-server");
    report.stages.push({ stage: "oauth-discovery", status: "ok" });
    try {
      const issuer = new URL(metadata.authorization_servers[0]);
      const discovery = `${issuer.origin}/.well-known/oauth-authorization-server${issuer.pathname.replace(/\/+$/, "")}`;
      const authorization = await fetchAt(discovery, { headers: { Accept: "application/json" } });
      if (!authorization.ok) {
        await authorization.body?.cancel();
        throw new Error("authorization-metadata-http-error");
      }
      const document = await messageFrom(authorization, null);
      if (typeof document.issuer !== "string" || document.issuer.replace(/\/+$/, "") !== issuer.toString().replace(/\/+$/, "") || ![document.authorization_endpoint, document.token_endpoint].every((value) => {
        try {
          const url = new URL(value);
          return url.protocol === "https:" && !url.username && !url.password;
        } catch {
          return false;
        }
      }) || !document.code_challenge_methods_supported?.includes("S256")) throw new Error("invalid-authorization-metadata");
      report.stages.push({ stage: "oauth-authorization-server", status: "ok" });
      report.oauthRegistration = document.registration_endpoint ? "dcr" : document.client_id_metadata_document_supported === true ? "cimd" : "provided-client-required";
    } catch {
      report.stages.push({ stage: "oauth-authorization-server", status: "failed" });
      report.nextSteps.push("Check authorization-server discovery, issuer, HTTPS authorization/token endpoints, and S256 PKCE support.");
    }
  } catch {
    report.stages.push({ stage: "oauth-discovery", status: "failed" });
    report.nextSteps.push("Check protected-resource metadata and the canonical OAuth resource URL.");
  }
  async function call(stage, method, params, notification = false) {
    const id = ++nextId;
    let response;
    try {
      response = await fetchAt(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ jsonrpc: "2.0", ...!notification ? { id } : {}, method, ...params ? { params } : {} })
      });
      if (!response.ok) {
        await response.body?.cancel();
        report.stages.push({ stage, status: "failed", httpStatus: response.status });
        if ([401, 403].includes(response.status)) {
          report.nextSteps.push("Reconnect the selected account in the host plugin settings. For CLI use, run apb login; an environment key takes precedence over a stored key.");
        }
        return null;
      }
      if (response.headers.get("mcp-session-id")) headers["Mcp-Session-Id"] = response.headers.get("mcp-session-id");
      if (notification) {
        await response.body?.cancel();
        report.stages.push({ stage, status: "ok" });
        return {};
      }
      const message = await messageFrom(response, id);
      if (message.jsonrpc !== "2.0" || message.id !== id) throw new Error("invalid-mcp-response");
      if (message.error) {
        report.stages.push({
          stage,
          status: "failed",
          reason: "server-rpc-error",
          ...Number.isInteger(message.error.code) ? { rpcCode: message.error.code } : {}
        });
        report.nextSteps.push("The request reached the MCP server and returned an RPC error. Check the active toolset, required arguments and connection permissions. Error bodies are omitted from this credential-safe report.");
        return null;
      }
      if (!message.result) throw new Error("invalid-mcp-response");
      report.stages.push({ stage, status: "ok" });
      return message.result;
    } catch {
      report.stages.push({ stage, status: "failed", reason: response ? "response-or-protocol-error" : "transport-error" });
      report.nextSteps.push(response ? "Check the MCP response format and negotiated protocol revision." : "Check DNS, TLS, connectivity, and the execution environment's network allowlist.");
      return null;
    }
  }
  const init = await call("initialize", "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "agentplaybooks-self-check", version: "1" }
  });
  if (!init) return report;
  if (typeof init.protocolVersion !== "string") {
    report.stages.at(-1).status = "failed";
    return report;
  }
  headers["MCP-Protocol-Version"] = init.protocolVersion;
  report.protocolVersion = init.protocolVersion;
  const apiVersion = init._meta?.["ai.agentplaybooks/apiVersion"];
  if (typeof apiVersion === "string" && /^\d+\.\d+\.\d+$/.test(apiVersion)) report.apiVersion = apiVersion;
  const revision = init._meta?.["ai.agentplaybooks/catalogRevision"];
  if (typeof revision === "string" && /^[a-zA-Z0-9_.-]{1,100}$/.test(revision)) report.serverCatalogRevision = revision;
  if (init.serverInfo && [init.serverInfo.name, init.serverInfo.version].every((value) => typeof value === "string" && /^[a-zA-Z0-9_. -]{1,100}$/.test(value))) {
    report.serverInfo = { name: init.serverInfo.name, version: init.serverInfo.version };
  }
  if (!await call("initialized", "notifications/initialized", void 0, true)) return report;
  const listed = await call("tools/list", "tools/list");
  if (!listed) return report;
  if (!Array.isArray(listed.tools) || listed.tools.some((tool) => typeof tool.name !== "string")) {
    report.stages.at(-1).status = "failed";
    return report;
  }
  report.toolCount = listed.tools.length;
  report.toolCatalogDigest = `sha256:${createHash2("sha256").update(JSON.stringify(listed.tools)).digest("hex")}`;
  report.moreTools = Boolean(listed.nextCursor);
  report.advertisedCapabilities = Object.fromEntries(["get_connection_info", "get_secret_status", "list_secrets", "use_secret", "use_secret_write", "reveal_secret"].map((name) => [name, listed.tools.some((tool) => tool.name === name)]));
  if (!report.advertisedCapabilities.list_secrets || !report.advertisedCapabilities.reveal_secret) {
    report.nextSteps.push("Compact/pinned catalogs can intentionally omit secret tools. Use find_tools(include_schemas=false) for short discovery, then true for the selected schema or public /api/tools/{name}; use the authenticated REST operation route if available. A missing host function proves neither absence of a secret nor a reveal-policy denial. Do not switch to a full catalog automatically.");
  }
  if (report.toolCount === 0) {
    report.nextSteps.push("The server returned an empty tool catalog. Check server permissions and refresh tools in the host, then start a new conversation.");
    return report;
  }
  if (profile && listed.tools.some((tool) => tool.name === "get_profile")) {
    const result = await call("profile", "tools/call", { name: "get_profile", arguments: {} });
    if (!result || result.isError || typeof result.structuredContent?.id !== "string" || !result.structuredContent.id.trim()) {
      if (result) report.stages.at(-1).status = "failed";
      return report;
    }
    const { id, name, email, nickname } = result.structuredContent;
    report.profile = { id, ...typeof name === "string" ? { name } : {}, ...typeof email === "string" ? { email } : {}, ...typeof nickname === "string" ? { nickname } : {} };
  }
  report.ok = report.stages.every((stage) => stage.status === "ok");
  report.nextSteps.push("If tools are still missing in ChatGPT/Codex cloud, refresh the registered plugin connection and start a new conversation. This check verifies the server path, not the host's cached catalog or account consent.");
  return report;
}
function printConnection(report, log = console.log) {
  log(`AgentPlaybooks connection: ${report.endpoint}`);
  for (const stage of report.stages) log(`  ${stage.stage}: ${stage.status}${stage.httpStatus ? ` (HTTP ${stage.httpStatus})` : ""}${stage.reason ? ` (${stage.reason})` : ""}${stage.rpcCode !== void 0 ? ` (RPC ${stage.rpcCode})` : ""}`);
  if (report.apiVersion) log(`  AgentPlaybooks API: ${report.apiVersion} (requested major 1)`);
  if (report.serverCatalogRevision) log(`  Catalog revision: ${report.serverCatalogRevision}`);
  if (report.serverInfo) log(`  Server: ${report.serverInfo.name} ${report.serverInfo.version}`);
  if (report.toolCount !== void 0) log(`  Tools: ${report.toolCount}${report.moreTools ? "+ (paginated)" : ""}`);
  if (report.profile) log(`  Account: ${report.profile.email ?? report.profile.name ?? report.profile.id}`);
  for (const step of report.nextSteps) log(`  ${step}`);
}

// src/auth-command.js
async function fetchTemplate(url, id, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${url}/api/connections?id=${encodeURIComponent(id)}`, {
    headers: { Accept: "application/json" }
  });
  if (response.status === 404) {
    throw new Error(`No connection template '${id}'. List them with: curl ${url}/api/connections`);
  }
  if (!response.ok) {
    throw new Error(`Could not read the connection catalogue (HTTP ${response.status}).`);
  }
  return response.json();
}
function planConsent(template) {
  if (!template.requiresConsent) {
    throw new Error(
      `'${template.id}' does not need consent \u2014 its credential is a token you paste in. Store it with: agentplaybooks secrets push ${template.secrets?.[0]?.name ?? "NAME"}`
    );
  }
  const auth = template.transport_config?.auth ?? {};
  if (!template.authorization_url) {
    throw new Error(`'${template.id}' is missing authorization_url in the catalogue.`);
  }
  if (!auth.token_url) {
    throw new Error(`'${template.id}' is missing token_url in the catalogue.`);
  }
  const refreshSecretName = auth.refresh_token_secret;
  if (!refreshSecretName) {
    throw new Error(`'${template.id}' does not say which secret to store the refresh token as.`);
  }
  return {
    templateId: template.id,
    authorizationUrl: template.authorization_url,
    scopes: auth.scopes ?? [],
    extraParams: template.authorization_params ?? {},
    refreshSecretName,
    // client_id in the config is a placeholder name when the template expects
    // the user to supply their own app; it is not a secret either way.
    clientIdPlaceholder: auth.client_id ?? null,
    clientSecretName: auth.client_secret ?? null
  };
}
async function completeConsentViaServer(plan, {
  url,
  guid,
  playbookKey,
  clientId,
  openBrowser: openBrowser2,
  fetchImpl = fetch,
  startServer = startCallbackServer,
  log = () => {
  },
  timeoutMs
}) {
  const { verifier, challenge } = pkcePair();
  const state = randomState();
  const server = startServer(timeoutMs ? { timeoutMs } : {});
  try {
    const port = await server.ready;
    const redirectUri = `http://127.0.0.1:${port}/callback`;
    const authorizeUrl = buildAuthorizeUrl({
      authorizationUrl: plan.authorizationUrl,
      clientId,
      redirectUri,
      scopes: plan.scopes,
      state,
      challenge,
      extraParams: plan.extraParams
    });
    log(`Opening your browser to ask ${plan.authorizationUrl} for consent.`);
    log(`If it does not open, visit:
  ${authorizeUrl}`);
    await openBrowser2(authorizeUrl);
    const query = await server.callback;
    const callback = interpretCallback(query, state);
    if (!callback.ok) throw new Error(callback.message);
    const response = await fetchImpl(`${url}/api/playbooks/${guid}/secrets/oauth-exchange`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${playbookKey}`
      },
      body: JSON.stringify({
        template_id: plan.templateId,
        code: callback.code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
        client_id: clientId
      })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(payload?.error || `The server could not complete the exchange (HTTP ${response.status}).`);
    }
    return payload;
  } finally {
    server.close();
  }
}
async function fetchConnectionState(url, guid, playbookKey, templateId, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl(
    `${url}/api/playbooks/${guid}/secrets/oauth-exchange?template_id=${encodeURIComponent(templateId)}`,
    { headers: { Accept: "application/json", Authorization: `Bearer ${playbookKey}` } }
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error || `Could not read the connection state (HTTP ${response.status}).`);
  }
  return payload;
}
function chooseClientId({ flagValue, envValue, configured }) {
  const explicit = [flagValue, envValue].find((value) => typeof value === "string" && value.trim());
  if (explicit) return { clientId: explicit.trim(), source: flagValue === explicit ? "flag" : "environment" };
  if (typeof configured === "string" && configured.trim()) {
    return { clientId: configured.trim(), source: "playbook" };
  }
  return { clientId: null, source: "prompt" };
}
function checkPrerequisites(state) {
  if (state?.client_secret_secret && state.client_secret_present === false) {
    return `'${state.client_secret_secret}' is not in this playbook's vault yet. The exchange needs it, so store it first:
  agentplaybooks secrets push ${state.client_secret_secret}`;
  }
  return null;
}

// src/sync.js
import { mkdir as mkdir4, readFile as readFile6, rename as rename4, writeFile as writeFile4, copyFile as copyFile2 } from "node:fs/promises";
import os4 from "node:os";
import path9 from "node:path";

// src/adapters.js
var import_yaml4 = __toESM(require_dist(), 1);
import { access as access2, mkdir as mkdir3, copyFile, readFile as readFile5, readdir as readdir3, rename as rename3, writeFile as writeFile3 } from "node:fs/promises";
import os3 from "node:os";
import { createHash as createHash4 } from "node:crypto";
import path7 from "node:path";

// src/sync-state.js
import { createHash as createHash3 } from "node:crypto";
import { lstat, mkdir as mkdir2, readFile as readFile4, rename as rename2, writeFile as writeFile2 } from "node:fs/promises";
import path6 from "node:path";
function fileHash(bytes) {
  return bytes === null ? null : createHash3("sha256").update(bytes).digest("hex");
}
async function hashFile(filename) {
  try {
    return fileHash(await readFile4(filename));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function loadSyncState(statePath) {
  try {
    const state = JSON.parse(await readFile4(statePath, "utf8"));
    if (state.version !== 1 || !state.files || Array.isArray(state.files) || typeof state.files !== "object") throw new Error("invalid state");
    return state;
  } catch (error) {
    if (error.code === "ENOENT") return { version: 1, files: {} };
    throw new Error("Cannot read sync state; restore .agentplaybooks/sync-state.json before updating managed files.");
  }
}
async function saveSyncState(statePath, state) {
  await mkdir2(path6.dirname(statePath), { recursive: true, mode: 448 });
  const temp = `${statePath}.${process.pid}.tmp`;
  await writeFile2(temp, JSON.stringify(state, null, 2) + "\n", { mode: 384 });
  await rename2(temp, statePath);
}
async function assertSafeSyncPath(root, relative) {
  const parts = relative.split(/[\\/]/);
  if (path6.isAbsolute(relative) || parts.some((part) => !part || part === "." || part === "..")) throw new Error("Sync path escapes its root.");
  let current = root;
  for (const part of parts) {
    current = path6.join(current, part);
    try {
      if ((await lstat(current)).isSymbolicLink()) throw new Error(`Sync path passes through a symlink: ${relative}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

// src/adapters.js
var TARGET_ADAPTERS = {
  claude: { platforms: ["claude"], mcpPlatforms: ["claude", "copilot", "shared-mcp"], skillsDir: ".claude/skills", agentDir: ".claude/agents", mcpPath: ".mcp.json", format: "json" },
  cursor: { platforms: ["cursor"], skillsDir: ".cursor/skills", agentDir: ".cursor/agents", mcpPath: ".cursor/mcp.json", format: "json" },
  codex: { platforms: ["codex"], skillsDir: ".codex/skills", agentDir: ".codex/agents", agentFormat: "toml", mcpPath: ".codex/config.toml", format: "toml" },
  copilot: {
    platforms: ["copilot"],
    mcpPlatforms: ["copilot", "claude", "shared-mcp"],
    skillsDir: ".github/skills",
    agentDir: ".github/agents",
    agentSuffix: ".agent.md",
    mcpPath: ".mcp.json",
    format: "json"
  },
  gemini: { platforms: ["gemini"], skillsDir: ".gemini/skills", agentDir: ".gemini/agents", mcpPath: ".gemini/settings.json", format: "json" },
  antigravity: { platforms: ["antigravity", "portable"], skillsDir: ".agents/skills" },
  // Grok Bot (xAI) discovers skills from a fixed set of roots that includes the
  // portable `.agents/skills` store, and its system prompt loads `AGENTS.md`
  // directly — so this target writes the portable store and needs no bridge
  // file. Its MCP servers are the one thing a file cannot provision: the app
  // keeps only an array of server *ids* in `~/.grokbot/settings.json`
  // (`mcpBoxServers`), and the definitions behind those ids live in the
  // account's MCP Box. `mcpUnsupported` is reported rather than skipped in
  // silence, because a playbook whose MCP servers quietly did not arrive looks
  // exactly like one that has none.
  grok: {
    platforms: ["grok", "portable"],
    skillsDir: ".agents/skills",
    mcpUnsupported: "Grok Bot's MCP servers live in the account's MCP Box, not in a project file. Add the playbook's own MCP endpoint (POST /api/mcp/<guid>) to the Box once, and its tools reach every Grok Bot session."
  },
  // Hermes Agent reads skills from its profile (`~/.hermes/skills`) *and* from
  // every directory listed under `skills.external_dirs` in its `config.yaml`.
  // Registering the portable store beats copying into the profile: nothing is
  // duplicated, the next `pull` is picked up without another sync, and Hermes'
  // own local skills keep precedence on a name collision — which is the right
  // order for a shared team playbook. MCP servers have no such indirection, so
  // those are written into `config.yaml` itself.
  hermes: {
    platforms: ["hermes", "portable"],
    mcpPlatforms: ["hermes"],
    skillsDir: ".agents/skills",
    profile: true,
    format: "yaml"
  }
};
var HERMES_SERVER_KEYS = /* @__PURE__ */ new Set(["command", "args", "env", "url", "headers"]);
var PORTABLE_PERSONA_PATH = ".agents/persona.md";
var SAFE_SKILL_NAME = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
var ADAPTER_TARGET_TYPES = Object.keys(TARGET_ADAPTERS);
var TARGET_HOME_MARKERS = {
  claude: ".claude",
  cursor: ".cursor",
  codex: ".codex",
  copilot: ".copilot",
  gemini: ".gemini",
  antigravity: ".gemini",
  hermes: ".hermes",
  grok: ".grokbot"
};
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  }
  return value;
}
function agentActions(report, targetIds, conflicts, { root }) {
  const actions = [];
  const groups = groupByName(report.inventory.agents ?? []);
  for (const [name, variants] of groups) {
    const digests = new Set(variants.map((item) => item.digest));
    const canonical = variants.find((item) => item.platform === "portable") ?? variants[0];
    for (const target of targetIds) {
      const adapter = TARGET_ADAPTERS[target];
      if (!adapter?.agentDir || variants.some((item) => adapter.platforms.includes(item.platform))) continue;
      if (digests.size > 1) {
        conflicts.push(conflict(target, "agent", name, "Custom agent definitions differ across platforms; resolve the drift before syncing.", variants.map((item) => item.source)));
        continue;
      }
      if (!SAFE_AGENT_NAME.test(name)) {
        conflicts.push(conflict(target, "agent", name, "Agent name is not a safe lowercase kebab-case file name.", variants.map((item) => item.source)));
        continue;
      }
      const suffix = adapter.agentSuffix ?? (adapter.agentFormat === "toml" ? ".toml" : ".md");
      const relativePath = `${adapter.agentDir}/${name}${suffix}`;
      actions.push({
        kind: "agent",
        target,
        name,
        action: "create",
        path: relativePath,
        absolutePath: path7.join(root, ...relativePath.split("/")),
        content: serializeAgent(canonical, target),
        from: canonical.source
      });
    }
  }
  return actions;
}
function canonicalJson(value) {
  return JSON.stringify(canonicalize(value));
}
function conflict(target, kind, name, reason, sources) {
  return { target, kind, name, reason, sources: sources.map(normalizePath) };
}
async function readIfExists(absolutePath) {
  try {
    return normalizeText(await readFile5(absolutePath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
function groupByName(items) {
  const groups = /* @__PURE__ */ new Map();
  for (const item of items) {
    const group = groups.get(item.name) ?? [];
    group.push(item);
    groups.set(item.name, group);
  }
  return groups;
}
async function directoryFiles(root) {
  const files = [];
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const entry of await readdir3(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const absolute = path7.join(current, entry.name);
      if (entry.isDirectory()) queue.push(absolute);
      else if (entry.isFile()) files.push(absolute);
    }
  }
  return files.sort((a, b) => a.localeCompare(b));
}
function sameFileContent(left, right) {
  if (left.equals(right)) return true;
  if (left.includes(0) || right.includes(0)) return false;
  return normalizeText(left.toString("utf8")) === normalizeText(right.toString("utf8"));
}
async function readBufferIfExists(absolutePath) {
  try {
    return await readFile5(absolutePath);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
async function skillActions(report, targetIds, conflicts, { root, syncState = { files: {} } }) {
  const actions = [];
  const groups = groupByName(report.inventory.skills);
  const planned = /* @__PURE__ */ new Set();
  for (const [name, variants] of groups) {
    const canonical = variants.find((item) => item.platform === "portable") ?? variants.find((item) => !syncState.files[item.source]) ?? variants[0];
    const sourceRoot = path7.dirname(canonical.absolutePath);
    const sourceFiles = await directoryFiles(sourceRoot);
    const authored = [];
    for (const variant of variants) {
      if (variant === canonical || !syncState.files[variant.source]) {
        authored.push(variant);
        continue;
      }
      const members = await directoryFiles(path7.dirname(variant.absolutePath));
      const unchanged = (await Promise.all(members.map(async (member) => {
        const source = normalizePath(path7.relative(root, member));
        return syncState.files[source]?.digest === fileHash(await readFile5(member));
      }))).every(Boolean);
      if (!unchanged) authored.push(variant);
    }
    const skillDigests = new Set(authored.map((item) => item.digest));
    const treeDigests = new Set(authored.map((item) => item.treeDigest ?? item.digest));
    for (const target of targetIds) {
      const adapter = TARGET_ADAPTERS[target];
      if (!adapter?.skillsDir) continue;
      if (skillDigests.size > 1 || treeDigests.size > 1 && canonical.platform !== "portable") {
        conflicts.push(conflict(target, "skill", name, "Skill definitions differ across platforms; resolve the drift before syncing.", variants.map((item) => item.source)));
        continue;
      }
      if (!SAFE_SKILL_NAME.test(name)) {
        conflicts.push(conflict(target, "skill", name, "Skill name is not a safe lowercase kebab-case directory name.", variants.map((item) => item.source)));
        continue;
      }
      const targetRoot = path7.join(root, ...adapter.skillsDir.split("/"), name);
      if (path7.resolve(targetRoot) === path7.resolve(sourceRoot)) continue;
      for (const sourceFile of sourceFiles) {
        const member = normalizePath(path7.relative(sourceRoot, sourceFile));
        const relativePath = `${adapter.skillsDir}/${name}/${member}`;
        const absolutePath = path7.join(targetRoot, ...member.split("/"));
        if (planned.has(absolutePath)) continue;
        const [content, existing] = await Promise.all([readFile5(sourceFile), readBufferIfExists(absolutePath)]);
        if (existing === null && syncState.files[relativePath]) {
          conflicts.push(conflict(
            target,
            member === "SKILL.md" ? "skill" : "skill-resource",
            name,
            `${relativePath} was deleted locally; restore it or explicitly reset its sync state before recreating it.`,
            [canonical.source, relativePath]
          ));
          continue;
        }
        if (existing !== null) {
          if (!sameFileContent(existing, content)) {
            if (syncState.files[relativePath]?.digest === fileHash(existing) && syncState.files[relativePath]?.from === canonical.source) {
              planned.add(absolutePath);
              actions.push({
                kind: member === "SKILL.md" ? "skill" : "skill-resource",
                target,
                name,
                action: "merge",
                path: relativePath,
                absolutePath,
                content,
                from: canonical.source,
                expectedHash: fileHash(existing)
              });
            } else {
              conflicts.push(conflict(target, member === "SKILL.md" ? "skill" : "skill-resource", name, `${relativePath} differs from the portable skill and was not overwritten.`, [canonical.source, relativePath]));
            }
          }
          continue;
        }
        planned.add(absolutePath);
        actions.push({
          kind: member === "SKILL.md" ? "skill" : "skill-resource",
          target,
          name,
          action: "create",
          path: relativePath,
          absolutePath,
          content,
          from: canonical.source,
          expectedHash: null
        });
      }
    }
  }
  return actions;
}
function tomlString(value) {
  return JSON.stringify(String(value));
}
function tomlServerSections(name, definition) {
  const known = /* @__PURE__ */ new Set(["command", "url", "args", "env"]);
  if (Object.keys(definition ?? {}).some((key) => !known.has(key))) return null;
  const lines = [`[mcp_servers.${name}]`];
  if (typeof definition.command === "string") lines.push(`command = ${tomlString(definition.command)}`);
  if (typeof definition.url === "string") lines.push(`url = ${tomlString(definition.url)}`);
  if (definition.args !== void 0) {
    if (!Array.isArray(definition.args) || definition.args.some((item) => typeof item !== "string")) return null;
    lines.push(`args = [${definition.args.map(tomlString).join(", ")}]`);
  }
  if (definition.env !== void 0) {
    const entries = Object.entries(definition.env ?? {});
    if (entries.some(([, value]) => typeof value !== "string")) return null;
    if (entries.length > 0) {
      lines.push("", `[mcp_servers.${name}.env]`);
      for (const [key, value] of entries) lines.push(`${key} = ${tomlString(value)}`);
    }
  }
  return `${lines.join("\n")}
`;
}
function mergedTomlContent(existingContent, additions, target, conflicts, existingSource) {
  const sections = [];
  for (const [name, definition] of Object.entries(additions)) {
    const section = tomlServerSections(name, definition);
    if (section === null) {
      conflicts.push(conflict(target, "mcp", name, "MCP server definition cannot be represented in Codex TOML; add it to .codex/config.toml manually.", [existingSource]));
      continue;
    }
    sections.push(section);
  }
  if (sections.length === 0) return { content: null, added: [] };
  const base = existingContent ? `${existingContent.replace(/\s*$/, "")}

` : "";
  return { content: `${base}${sections.join("\n")}`, added: Object.keys(additions) };
}
function mergedJsonContent(existingContent, additions, target, conflicts, mcpPath) {
  let document = { mcpServers: {} };
  if (existingContent !== null) {
    try {
      document = JSON.parse(existingContent);
    } catch {
      conflicts.push(conflict(target, "mcp", mcpPath, "Existing MCP configuration is not valid JSON.", [mcpPath]));
      return { content: null, added: [] };
    }
    if (!document.mcpServers || typeof document.mcpServers !== "object" || Array.isArray(document.mcpServers)) {
      document.mcpServers = {};
    }
  }
  for (const [name, definition] of Object.entries(additions)) {
    document.mcpServers[name] = definition;
  }
  return { content: `${JSON.stringify(document, null, 2)}
`, added: Object.keys(additions) };
}
function mcpAdditionsFor(adapter, groups, target, conflicts) {
  const platforms = adapter.mcpPlatforms ?? adapter.platforms;
  const additions = {};
  for (const [name, variants] of groups) {
    if (variants.some((item) => platforms.includes(item.platform))) continue;
    const canonical = new Set(variants.map((item) => canonicalJson(item.definition)));
    if (canonical.size > 1) {
      conflicts.push(conflict(target, "mcp", name, "MCP server definitions differ across platforms; resolve the drift before syncing.", variants.map((item) => item.source)));
      continue;
    }
    additions[name] = variants[0].definition;
  }
  return additions;
}
function mcpActions(report, targetIds, conflicts, { root }) {
  const actions = [];
  const groups = groupByName(report.inventory.mcpServers);
  const planned = /* @__PURE__ */ new Set();
  for (const target of targetIds) {
    const adapter = TARGET_ADAPTERS[target];
    if (!adapter?.mcpPath) {
      if (adapter?.mcpUnsupported && groups.size > 0) {
        const names = [...groups.keys()].sort().join(", ");
        conflicts.push(conflict(target, "mcp", names, adapter.mcpUnsupported, report.inventory.mcpConfigs.map((config) => config.source)));
      }
      continue;
    }
    const additions = mcpAdditionsFor(adapter, groups, target, conflicts);
    if (Object.keys(additions).length === 0) continue;
    if (planned.has(adapter.mcpPath)) continue;
    const existing = report.inventory.mcpConfigs.find((config) => config.source === adapter.mcpPath);
    const existingContent = existing ? existing.content : null;
    const merged = adapter.format === "toml" ? mergedTomlContent(existingContent, additions, target, conflicts, adapter.mcpPath) : mergedJsonContent(existingContent, additions, target, conflicts, adapter.mcpPath);
    if (merged.content === null || merged.added.length === 0) continue;
    actions.push({
      kind: "mcp-config",
      target,
      name: adapter.mcpPath,
      action: existing ? "merge" : "create",
      path: adapter.mcpPath,
      absolutePath: path7.join(root, ...adapter.mcpPath.split("/")),
      servers: merged.added.sort(),
      content: merged.content
    });
    planned.add(adapter.mcpPath);
  }
  return actions;
}
function samePath(left, right) {
  const a = path7.resolve(left);
  const b = path7.resolve(right);
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}
function unrepresentableServerKeys(definition) {
  return Object.keys(definition ?? {}).filter((key) => !HERMES_SERVER_KEYS.has(key));
}
function connectionOnly(definition) {
  return Object.fromEntries(
    Object.entries(definition ?? {}).filter(([key]) => HERMES_SERVER_KEYS.has(key))
  );
}
function mergedHermesConfig(existingContent, additions, externalDir, { conflicts, display, homedir, env }) {
  const document = (0, import_yaml4.parseDocument)(existingContent ?? "", { strict: true, uniqueKeys: true });
  if (document.errors.length > 0 || document.contents !== null && !(0, import_yaml4.isMap)(document.contents)) {
    conflicts.push(conflict("hermes", "hermes-config", display, `${display} is not a YAML mapping this tool can safely merge into; add the entries by hand.`, [display]));
    return { content: null, servers: [], externalDirs: [] };
  }
  if (document.contents === null) document.contents = document.createNode({});
  const servers = [];
  for (const [name, definition] of Object.entries(additions)) {
    const unrepresentable = unrepresentableServerKeys(definition);
    if (unrepresentable.length > 0) {
      conflicts.push(conflict("hermes", "mcp", name, `MCP server definition uses keys Hermes' config.yaml does not accept (${unrepresentable.join(", ")}); add it with 'hermes mcp add' instead.`, [display]));
      continue;
    }
    const current = document.getIn(["mcp_servers", name], true);
    if (current !== void 0) {
      const currentValue = typeof current?.toJSON === "function" ? current.toJSON() : current;
      if (canonicalJson(connectionOnly(currentValue)) !== canonicalJson(connectionOnly(definition))) {
        conflicts.push(conflict("hermes", "mcp", name, `${display} already defines '${name}' with a different connection; not overwritten.`, [display]));
      }
      continue;
    }
    document.setIn(["mcp_servers", name], definition);
    servers.push(name);
  }
  const externalDirs = [];
  const configured = externalDir === null ? null : document.getIn(["skills", "external_dirs"], true);
  if (externalDir === null) {
    if (servers.length === 0) return { content: null, servers, externalDirs };
    const serialized2 = document.toString({ lineWidth: 0 });
    return {
      content: serialized2.endsWith("\n") ? serialized2 : `${serialized2}
`,
      servers: servers.sort(),
      externalDirs
    };
  }
  const configuredList = configured === void 0 ? [] : typeof configured?.toJSON === "function" ? configured.toJSON() : configured;
  if (!Array.isArray(configuredList)) {
    conflicts.push(conflict("hermes", "hermes-config", display, `skills.external_dirs in ${display} is not a list; add the skill directory by hand.`, [display]));
  } else {
    const store = normalizePath(externalDir);
    const alreadyListed = configuredList.some((entry) => typeof entry === "string" && samePath(expandConfiguredPath(entry, { homedir, env }), externalDir));
    if (!alreadyListed) {
      if (configured === void 0) document.setIn(["skills", "external_dirs"], [store]);
      else document.addIn(["skills", "external_dirs"], store);
      externalDirs.push(store);
    }
  }
  if (servers.length === 0 && externalDirs.length === 0) return { content: null, servers, externalDirs };
  const serialized = document.toString({ lineWidth: 0 });
  return {
    content: serialized.endsWith("\n") ? serialized : `${serialized}
`,
    servers: servers.sort(),
    externalDirs
  };
}
async function hermesActions(report, targetIds, conflicts, { root, homedir, env, platform, skipMcp, hermesProfileName }) {
  if (!targetIds.includes("hermes")) return [];
  const profile = await hermesProfile({ homedir, env, platform, profile: hermesProfileName });
  const actions = [];
  const configPath = path7.join(profile.directory, "config.yaml");
  const configDisplay = `${profile.display}/config.yaml`;
  let existingConfig = await readIfExists(configPath);
  let seededFrom = null;
  if (existingConfig === null && hermesProfileName) {
    const installation = await hermesProfile({ homedir, env, platform });
    existingConfig = await readIfExists(path7.join(installation.directory, "config.yaml"));
    if (existingConfig !== null) seededFrom = `${installation.display}/config.yaml`;
  }
  const additions = skipMcp ? {} : mcpAdditionsFor(TARGET_ADAPTERS.hermes, groupByName(report.inventory.mcpServers), "hermes", conflicts);
  const merged = mergedHermesConfig(existingConfig, additions, path7.join(root, ".agents", "skills"), {
    conflicts,
    display: configDisplay,
    homedir,
    env
  });
  if (merged.content !== null) {
    actions.push({
      kind: "hermes-config",
      target: "hermes",
      name: "config.yaml",
      action: existingConfig === null ? "create" : seededFrom ? "create" : "merge",
      path: configDisplay,
      absolutePath: configPath,
      seededFrom,
      servers: merged.servers,
      externalDirs: merged.externalDirs,
      content: merged.content
    });
  }
  const persona = await readIfExists(path7.join(root, ...PORTABLE_PERSONA_PATH.split("/")));
  if (persona !== null && persona.trim().length > 0) {
    const soulPath = path7.join(profile.directory, "SOUL.md");
    const soulDisplay = `${profile.display}/SOUL.md`;
    const content = persona.endsWith("\n") ? persona : `${persona}
`;
    const current = await readIfExists(soulPath);
    if (current === null) {
      actions.push({
        kind: "persona",
        target: "hermes",
        name: "SOUL.md",
        action: "create",
        path: soulDisplay,
        absolutePath: soulPath,
        content,
        from: PORTABLE_PERSONA_PATH
      });
    } else if (current !== content) {
      conflicts.push(conflict("hermes", "persona", "SOUL.md", `${soulDisplay} differs from the playbook persona and was not overwritten. Hermes seeds a default SOUL.md on first run \u2014 delete it (or merge the two) and re-run.`, [PORTABLE_PERSONA_PATH]));
    }
  }
  return actions;
}
var CLAUDE_IMPORT_LINE = "@AGENTS.md";
var CLAUDE_BRIDGE_CONTENT = `# Project instructions

${CLAUDE_IMPORT_LINE}
`;
var HERMES_INSTRUCTION_SHADOWS = [".hermes.md", "HERMES.md"];
function hermesInstructionConflicts(report, targetIds, conflicts) {
  if (!targetIds.includes("hermes")) return;
  const agents = report.inventory.instructions.find((item) => item.source === "AGENTS.md");
  if (!agents) return;
  const shadow = report.inventory.instructions.find((item) => HERMES_INSTRUCTION_SHADOWS.includes(item.source));
  if (!shadow || shadow.content === agents.content) return;
  conflicts.push(conflict("hermes", "instructions", shadow.source, `Hermes loads only the first project context file it finds, so ${shadow.source} hides AGENTS.md. Keep one of them, or make ${shadow.source} point at AGENTS.md.`, [shadow.source, "AGENTS.md"]));
}
async function instructionActions(report, targetIds, conflicts, { root }) {
  hermesInstructionConflicts(report, targetIds, conflicts);
  if (!targetIds.includes("claude")) return [];
  const hasAgentsFile = report.inventory.instructions.some((item) => item.source === "AGENTS.md");
  if (!hasAgentsFile) return [];
  const existing = report.inventory.instructions.find((item) => item.source === "CLAUDE.md");
  if (!existing) {
    return [{
      kind: "instructions",
      target: "claude",
      name: "CLAUDE.md",
      action: "create",
      path: "CLAUDE.md",
      absolutePath: path7.join(root, "CLAUDE.md"),
      content: CLAUDE_BRIDGE_CONTENT,
      from: "AGENTS.md"
    }];
  }
  if (!existing.content.includes(CLAUDE_IMPORT_LINE)) {
    conflicts.push(conflict("claude", "instructions", "CLAUDE.md", `CLAUDE.md does not import AGENTS.md, so Claude Code will not load it. Add a '${CLAUDE_IMPORT_LINE}' line.`, ["CLAUDE.md", "AGENTS.md"]));
  }
  return [];
}
async function detectInstalledTargets(homedir = os3.homedir(), env = process.env, platform = process.platform) {
  const detected = [];
  for (const [type, marker] of Object.entries(TARGET_HOME_MARKERS)) {
    const directory = type === "hermes" ? (await hermesProfile({ homedir, env, platform })).directory : path7.join(homedir, marker);
    try {
      await access2(directory);
      detected.push(type);
    } catch {
      continue;
    }
  }
  return detected;
}
async function planAdapters(report, targets, {
  homedir = os3.homedir(),
  env = process.env,
  platform = process.platform,
  skipMcp = false,
  // A Hermes bot or group is its own profile directory. Naming one here points
  // every hermes-target write at `profiles/<name>/` instead of the main
  // profile, which is what makes one playbook drive one bot.
  hermesProfileName = "",
  syncState
} = {}) {
  const root = report.inventory.root;
  const targetIds = targets.filter((target) => target.enabled && TARGET_ADAPTERS[target.type]).map((target) => target.type);
  const conflicts = [];
  const actions = [
    ...await instructionActions(report, targetIds, conflicts, { root }),
    ...await skillActions(report, targetIds, conflicts, { root, syncState }),
    ...agentActions(report, targetIds, conflicts, { root }),
    ...skipMcp ? [] : mcpActions(report, targetIds, conflicts, { root }),
    ...await hermesActions(report, targetIds, conflicts, { root, homedir, env, platform, skipMcp, hermesProfileName })
  ];
  actions.sort((a, b) => a.path.localeCompare(b.path));
  return { actions, conflicts };
}
async function atomicWrite(absolutePath, content) {
  await mkdir3(path7.dirname(absolutePath), { recursive: true });
  const tempPath = path7.join(path7.dirname(absolutePath), `.${path7.basename(absolutePath)}.${process.pid}.tmp`);
  await writeFile3(tempPath, content, { encoding: "utf8", mode: 384 });
  await rename3(tempPath, absolutePath);
}
function backupName(displayPath) {
  return displayPath.replace(/^~\//, "HOME/").replace(/^\$([A-Za-z_][A-Za-z0-9_]*)\//, "$1/").replace(/^%([A-Za-z_][A-Za-z0-9_]*)%\//, "$1/").split("/").join("__");
}
async function applyAdapters(actions, backupDirectory) {
  const written = [];
  const backups = [];
  for (const action of actions) {
    if (action.action === "merge") {
      await mkdir3(backupDirectory, { recursive: true, mode: 448 });
      const backupPath = path7.join(backupDirectory, backupName(action.path));
      await copyFile(action.absolutePath, backupPath);
      backups.push(backupPath);
    }
    await atomicWrite(action.absolutePath, action.content);
    written.push(action.path);
  }
  return { written, backups };
}
async function planHermesMcpServersAction({
  definitions,
  conflicts = [],
  homedir = os3.homedir(),
  env = process.env,
  platform = process.platform,
  hermesHome: hermesHome2,
  hermesProfileName = "",
  externalDir = null
}) {
  const profile = await hermesProfile({ homedir, env, platform, hermesHome: hermesHome2, profile: hermesProfileName });
  const configPath = path7.join(profile.directory, "config.yaml");
  const display = `${profile.display}/config.yaml`;
  const existingContent = await readIfExists(configPath);
  const merged = mergedHermesConfig(existingContent, definitions, externalDir, {
    conflicts,
    display,
    homedir,
    env
  });
  if (merged.content === null) return null;
  return {
    kind: "mcp-config",
    target: "hermes",
    name: display,
    action: existingContent === null ? "create" : "merge",
    path: display,
    absolutePath: configPath,
    servers: merged.servers,
    content: merged.content,
    expectedHash: existingContent === null ? null : createHash4("sha256").update(existingContent).digest("hex")
  };
}
function planMcpServersAction({ root, target, definitions, existingContent = null, conflicts = [] }) {
  const adapter = TARGET_ADAPTERS[target];
  if (!adapter?.mcpPath) {
    conflicts.push(conflict(
      target,
      "mcp",
      Object.keys(definitions).join(", "),
      adapter?.mcpUnsupported ?? `${target} cannot receive MCP servers from a config file.`,
      []
    ));
    return null;
  }
  const merged = adapter.format === "toml" ? mergedTomlContent(existingContent, definitions, target, conflicts, adapter.mcpPath) : mergedJsonContent(existingContent, definitions, target, conflicts, adapter.mcpPath);
  if (merged.content === null || merged.added.length === 0) return null;
  return {
    kind: "mcp-config",
    target,
    name: adapter.mcpPath,
    action: existingContent === null ? "create" : "merge",
    path: adapter.mcpPath,
    absolutePath: path7.join(root, ...adapter.mcpPath.split("/")),
    servers: merged.added,
    content: merged.content,
    expectedHash: existingContent === null ? null : createHash4("sha256").update(existingContent).digest("hex")
  };
}

// src/manifest.js
import path8 from "node:path";
function slugify(value) {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  return slug || "agent-playbook";
}
function sourceRef(item) {
  return {
    source: item.source,
    platform: item.platform,
    digest: item.digest
  };
}
var ENV_REFERENCE_PATTERNS = [
  /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
  /(?<![\w$])\$([A-Za-z_][A-Za-z0-9_]*)/g,
  /^env:([A-Za-z_][A-Za-z0-9_]*)$/g
];
function collectEnvReferences(value, found) {
  if (typeof value === "string") {
    for (const pattern of ENV_REFERENCE_PATTERNS) {
      for (const match of value.matchAll(pattern)) found.add(match[1]);
    }
    return found;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectEnvReferences(item, found);
    return found;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectEnvReferences(item, found);
  }
  return found;
}
function secretReferences(report) {
  const found = /* @__PURE__ */ new Set();
  for (const server of report.inventory.mcpServers) {
    collectEnvReferences(server.definition, found);
  }
  return [...found].sort().map((name) => ({ name, ref: `env:${name}`, required: true }));
}
function createManifest(report, { displayName } = {}) {
  const projectName = displayName ?? path8.basename(report.inventory.root);
  const platforms = /* @__PURE__ */ new Set([
    ...report.inventory.instructions.map((item) => item.platform),
    ...report.inventory.skills.map((item) => item.platform),
    ...(report.inventory.agents ?? []).map((item) => item.platform),
    ...report.inventory.mcpServers.map((item) => item.platform)
  ]);
  const supportedTargets = /* @__PURE__ */ new Set(["codex", "claude", "cursor", "copilot", "gemini"]);
  const targets = [...platforms].filter((platform) => supportedTargets.has(platform)).sort().map((platform) => ({ id: platform, type: platform, enabled: true, config: {} }));
  return {
    apiVersion: "agentplaybooks.ai/v1alpha1",
    kind: "Playbook",
    metadata: {
      name: slugify(projectName),
      displayName: projectName,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    },
    spec: {
      instructions: report.inventory.instructions.map(sourceRef).sort((a, b) => a.source.localeCompare(b.source)),
      skills: report.inventory.skills.map((item) => ({
        ...sourceRef({ ...item, digest: item.treeDigest ?? item.digest }),
        name: item.name,
        ...item.description ? { description: item.description } : {},
        // Listed for the same reason `secrets` is: a playbook should say what
        // it needs from outside itself before anyone tries to run it. The
        // digest already covers the recordings' content; this says which hosts
        // an agent has to be able to reach.
        ...item.demonstrations?.length ? { demonstrations: item.demonstrations } : {}
      })).sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source)),
      agents: (report.inventory.agents ?? []).map((item) => ({
        ...sourceRef(item),
        name: item.name,
        description: item.description,
        ...item.tools.length > 0 ? { tools: item.tools } : {},
        ...item.model ? { model: item.model } : {},
        ...item.extensions ? { extensions: item.extensions } : {}
      })).sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source)),
      connections: {
        mcp: report.inventory.mcpServers.map((server) => ({
          name: server.name,
          source: server.source,
          platform: server.platform,
          transport: server.transport,
          digest: server.digest
        })).sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source))
      },
      memory: {
        mode: "disabled",
        writeBack: false
      },
      secrets: secretReferences(report),
      targets,
      policies: {
        network: "allowlist",
        physicalActions: "deny",
        humanApproval: "on-risk",
        emergencyStopRequired: false,
        allowedTools: [],
        deniedTools: []
      },
      governance: {
        environment: "draft",
        approvalRequired: false,
        signedArtifacts: false,
        inherits: []
      }
    }
  };
}
function comparableManifest(manifest) {
  const copy = structuredClone(manifest);
  delete copy.metadata?.generatedAt;
  return copy;
}

// src/sync.js
var MANIFEST_NAME = "agentplaybook.json";
async function readExisting(manifestPath) {
  try {
    return JSON.parse(await readFile6(manifestPath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw new Error(`Cannot read existing ${MANIFEST_NAME}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
function timestampForPath() {
  return (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
}
async function atomicWrite2(manifestPath, manifest) {
  const directory = path9.dirname(manifestPath);
  await mkdir4(directory, { recursive: true, mode: 448 });
  const tempPath = path9.join(directory, `.${MANIFEST_NAME}.${process.pid}.tmp`);
  await writeFile4(tempPath, `${JSON.stringify(manifest, null, 2)}
`, { encoding: "utf8", mode: 384 });
  await rename4(tempPath, manifestPath);
}
async function planSync(target, options = {}) {
  const report = await runDoctor(target);
  return planFrom(report, path9.join(report.inventory.root, MANIFEST_NAME), options);
}
async function planGlobalSync(options = {}) {
  const homedir = options.homedir ?? os4.homedir();
  const report = await runGlobalDoctor(options);
  const manifestPath = path9.join(homedir, ".agentplaybooks", MANIFEST_NAME);
  return planFrom(report, manifestPath, { ...options, homedir, skipMcp: true, scope: "global" });
}
async function planFrom(report, manifestPath, options = {}) {
  const statePath = path9.join(path9.dirname(manifestPath), ...options.scope === "global" ? [] : [".agentplaybooks"], "sync-state.json");
  const syncState = await loadSyncState(statePath);
  const existing = await readExisting(manifestPath);
  const discovered = createManifest(report);
  const manifest = existing?.apiVersion === discovered.apiVersion && existing?.kind === discovered.kind ? mergeExisting(discovered, existing) : discovered;
  const requested = options.targets ?? [];
  enableRequestedTargets(manifest, requested);
  const manifestChanged = !existing || JSON.stringify(comparableManifest(existing)) !== JSON.stringify(comparableManifest(manifest));
  const adapters = await planAdapters(report, adapterWriteTargets(manifest, requested), { ...options, syncState });
  for (const action of adapters.actions) {
    if (!Object.hasOwn(action, "expectedHash")) action.expectedHash = await hashFile(action.absolutePath);
  }
  const writableTargets = manifest.spec.targets.filter((target) => target.enabled && ADAPTER_TARGET_TYPES.includes(target.type));
  const suggestedTargets = writableTargets.length === 0 ? (await detectInstalledTargets(options.homedir, options.env, options.platform)).filter(
    (type) => !manifest.spec.targets.some((target) => target.type === type && target.enabled)
  ) : [];
  return {
    report,
    syncState,
    statePath,
    expectedStateHash: await hashFile(statePath),
    expectedManifestHash: await hashFile(manifestPath),
    manifest,
    manifestPath,
    existing,
    manifestChanged,
    changed: manifestChanged || adapters.actions.length > 0,
    action: existing ? manifestChanged ? "update" : "none" : "create",
    fileActions: adapters.actions,
    conflicts: adapters.conflicts,
    suggestedTargets,
    scope: options.scope ?? "project"
  };
}
function mergeSecrets(discovered, existing) {
  const merged = new Map(discovered.map((secret) => [secret.name, secret]));
  for (const secret of existing ?? []) merged.set(secret.name, secret);
  return [...merged.values()].sort((a, b) => a.name.localeCompare(b.name));
}
function enableRequestedTargets(manifest, requested) {
  for (const type of requested) {
    if (!ADAPTER_TARGET_TYPES.includes(type)) {
      throw new Error(`Unknown target '${type}'. Known targets: ${ADAPTER_TARGET_TYPES.join(", ")}.`);
    }
    const existingTarget = manifest.spec.targets.find((target) => target.type === type);
    if (existingTarget) existingTarget.enabled = true;
    else manifest.spec.targets.push({ id: type, type, enabled: true, config: {} });
  }
}
function adapterWriteTargets(manifest, requested) {
  if (requested.length === 0) return manifest.spec.targets;
  const requestedTypes = new Set(requested);
  return manifest.spec.targets.filter((target) => requestedTypes.has(target.type));
}
function mergeExisting(discovered, existing) {
  const detectedTargets = new Map(discovered.spec.targets.map((target) => [target.id, target]));
  for (const target of existing.spec?.targets ?? []) detectedTargets.set(target.id, target);
  return {
    ...discovered,
    metadata: {
      ...discovered.metadata,
      ...existing.metadata,
      generatedAt: discovered.metadata.generatedAt
    },
    spec: {
      ...discovered.spec,
      memory: existing.spec?.memory ?? discovered.spec.memory,
      secrets: mergeSecrets(discovered.spec.secrets, existing.spec?.secrets),
      targets: [...detectedTargets.values()],
      policies: existing.spec?.policies ?? discovered.spec.policies,
      governance: existing.spec?.governance ?? discovered.spec.governance
    }
  };
}
async function applySync(plan) {
  if (!plan.changed) return { applied: false, backupPath: null, written: [], backups: [] };
  if (await hashFile(plan.manifestPath) !== plan.expectedManifestHash || await hashFile(plan.statePath) !== plan.expectedStateHash) {
    throw new Error("Manifest or sync state changed after preview; run sync again.");
  }
  if (plan.scope === "project") {
    await assertSafeSyncPath(plan.report.inventory.root, "agentplaybook.json");
    await assertSafeSyncPath(plan.report.inventory.root, ".agentplaybooks/sync-state.json");
  }
  for (const action of plan.fileActions) {
    const relative = path9.relative(plan.report.inventory.root, action.absolutePath);
    if (!relative.startsWith("..") && !path9.isAbsolute(relative)) await assertSafeSyncPath(plan.report.inventory.root, relative);
    if (await hashFile(action.absolutePath) !== action.expectedHash) throw new Error(`Sync target changed after preview: ${action.path}`);
  }
  const backupDirectory = path9.join(path9.dirname(plan.manifestPath), ".agentplaybooks", "backups", timestampForPath());
  await assertSafeSyncPath(path9.dirname(plan.manifestPath), path9.relative(path9.dirname(plan.manifestPath), backupDirectory));
  let backupPath = null;
  if (plan.manifestChanged && plan.existing) {
    await mkdir4(backupDirectory, { recursive: true, mode: 448 });
    backupPath = path9.join(backupDirectory, MANIFEST_NAME);
    await copyFile2(plan.manifestPath, backupPath);
  }
  if (plan.manifestChanged) {
    await atomicWrite2(plan.manifestPath, plan.manifest);
  }
  const { written, backups } = await applyAdapters(plan.fileActions, backupDirectory);
  const files = { ...plan.syncState.files };
  for (const action of plan.fileActions) {
    if (!["skill", "skill-resource"].includes(action.kind)) continue;
    files[action.path] = { digest: fileHash(Buffer.isBuffer(action.content) ? action.content : Buffer.from(action.content)), from: action.from };
  }
  if (plan.fileActions.some((action) => ["skill", "skill-resource"].includes(action.kind))) {
    await saveSyncState(plan.statePath, { version: 1, files });
  }
  return { applied: true, backupPath, written, backups };
}
function printTargetSuggestion(plan) {
  if (plan.suggestedTargets.length === 0) return;
  console.log("");
  console.log("No deployment target is enabled, so no platform files can be written.");
  console.log(`Agent tools detected for this user: ${plan.suggestedTargets.join(", ")}.`);
  console.log(`Enable one with, for example: agentplaybooks sync --target=${plan.suggestedTargets[0]} --apply`);
}
function actionDetail(action) {
  const parts = [];
  if (action.from) parts.push(`from ${action.from}`);
  if (action.seededFrom) parts.push(`seeded from ${action.seededFrom}`);
  if (action.servers?.length) parts.push(`+ ${action.servers.join(", ")}`);
  if (action.externalDirs?.length) parts.push(`external skills: ${action.externalDirs.join(", ")}`);
  return parts.length > 0 ? ` (${parts.join("; ")})` : "";
}
function printSyncPlan(plan) {
  if (plan.scope === "global") {
    console.log("Scope: your home-scoped agent stores. MCP configuration is left alone \u2014 see 'doctor --global' for drift.");
  }
  if (!plan.changed && plan.conflicts.length === 0) {
    console.log(`${MANIFEST_NAME} and platform files are already in sync.`);
    printTargetSuggestion(plan);
    return;
  }
  if (plan.manifestChanged) {
    console.log(`Sync plan: ${plan.action} ${plan.manifestPath}`);
    console.log(`  ${plan.manifest.spec.instructions.length} instruction file(s)`);
    console.log(`  ${plan.manifest.spec.skills.length} skill(s)`);
    console.log(`  ${plan.manifest.spec.agents.length} custom agent(s)`);
    console.log(`  ${plan.manifest.spec.connections.mcp.length} MCP server definition(s)`);
    console.log(`  ${plan.manifest.spec.targets.length} deployment target(s)`);
    if (plan.manifest.spec.secrets.length > 0) {
      console.log(`  ${plan.manifest.spec.secrets.length} secret reference(s): ${plan.manifest.spec.secrets.map((secret) => secret.name).join(", ")}`);
    }
  }
  for (const action of plan.fileActions) {
    console.log(`  [${action.target}] ${action.action} ${action.path}${actionDetail(action)}`);
  }
  for (const item of plan.conflicts) {
    console.log(`  [conflict:${item.target}] ${item.kind} '${item.name}': ${item.reason}`);
    for (const source of item.sources) console.log(`    - ${source}`);
  }
  if (plan.changed) {
    console.log("No files have been changed. Run again with --apply to write these changes.");
  }
  printTargetSuggestion(plan);
}

// src/agent-plugins.js
import { copyFile as copyFile3, mkdir as mkdir5, readFile as readFile8, readdir as readdir5, realpath, rename as rename5, writeFile as writeFile5 } from "node:fs/promises";
import path11 from "node:path";

// src/snapshot.js
import { createHash as createHash5 } from "node:crypto";
import { lstat as lstat2, readFile as readFile7, readdir as readdir4 } from "node:fs/promises";
import path10 from "node:path";
var SNAPSHOT_FORMAT = "agentplaybooks.portable-snapshot/v1";
var SNAPSHOT_MAX_FILES = 1e3;
var SNAPSHOT_MAX_BYTES = 4 * 1024 * 1024;
var MAX_FILE_BYTES = 1024 * 1024;
var SKILL_NAME = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
function validSnapshotPath(value) {
  if (typeof value !== "string" || !value || value.includes("\\") || value.startsWith("/") || value.includes("\0")) return false;
  const segments = value.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.includes(":"))) return false;
  if (["AGENTS.md", "agentplaybook.json", ".agents/mcp.json", ".agents/persona.md"].includes(value)) return true;
  if (segments[0] === ".agents" && segments[1] === "agents" && segments.length === 3) {
    return segments[2].endsWith(".md") && SAFE_AGENT_NAME.test(segments[2].slice(0, -3));
  }
  return segments[0] === ".agents" && segments[1] === "skills" && segments.length >= 4 && SKILL_NAME.test(segments[2]);
}
function sha256(buffer) {
  return `sha256:${createHash5("sha256").update(buffer).digest("hex")}`;
}
function textIfUtf8(buffer) {
  if (buffer.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
}
function unsafeCredentialField(definition) {
  for (const field of ["env", "headers"]) {
    for (const [key, value] of Object.entries(definition?.[field] ?? {})) {
      if (!/(?:key|token|secret|pass|auth|credential)/i.test(key)) continue;
      if (typeof value !== "string") return `${field}.${key}`;
      if (!/(?:\$\{[A-Za-z_][A-Za-z0-9_]*\}|\$[A-Za-z_][A-Za-z0-9_]*|env:[A-Za-z_][A-Za-z0-9_]*|vault:[^\s]+)/.test(value)) return `${field}.${key}`;
    }
  }
  return null;
}
async function treeFiles(root) {
  const files = [];
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const entry of await readdir4(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const absolute = path10.join(current, entry.name);
      if (entry.isDirectory()) queue.push(absolute);
      else if (entry.isFile()) files.push(absolute);
    }
  }
  return files.sort((a, b) => a.localeCompare(b));
}
function groupByName2(items) {
  const groups = /* @__PURE__ */ new Map();
  for (const item of items ?? []) {
    const group = groups.get(item.name) ?? [];
    group.push(item);
    groups.set(item.name, group);
  }
  return groups;
}
function validateSnapshot(snapshot) {
  if (!snapshot || snapshot.format !== SNAPSHOT_FORMAT || !Array.isArray(snapshot.files)) throw new Error("Unsupported portable snapshot format.");
  if (snapshot.files.length > SNAPSHOT_MAX_FILES) throw new Error("Portable snapshot has too many files.");
  const seen = /* @__PURE__ */ new Set();
  let total = 0;
  for (const file of snapshot.files) {
    if (!validSnapshotPath(file?.path) || seen.has(file.path.toLowerCase())) throw new Error(`Unsafe or duplicate snapshot path: ${String(file?.path)}.`);
    seen.add(file.path.toLowerCase());
    if (typeof file.content !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.content)) throw new Error(`Invalid base64 for ${file.path}.`);
    const bytes = Buffer.from(file.content, "base64");
    total += bytes.length;
    if (bytes.length > MAX_FILE_BYTES || total > SNAPSHOT_MAX_BYTES) throw new Error("Portable snapshot exceeds the size limit.");
    if (file.sha256 !== sha256(bytes)) throw new Error(`Snapshot checksum mismatch for ${file.path}.`);
  }
  if (snapshot.files.length === 0) throw new Error("Portable snapshot contains no files.");
  return snapshot;
}
function snapshotDigest(snapshot) {
  validateSnapshot(snapshot);
  const hash = createHash5("sha256");
  for (const file of [...snapshot.files].sort((a, b) => a.path.localeCompare(b.path))) {
    hash.update(file.path);
    hash.update("\0");
    hash.update(Buffer.from(file.content, "base64"));
    hash.update("\0");
  }
  return `sha256:${hash.digest("hex")}`;
}
async function buildPortableSnapshot(report, root, manifest, instructions, { skipMcp = false } = {}) {
  const files = /* @__PURE__ */ new Map();
  const conflicts = [];
  const add = (relative, content, source) => {
    if (!validSnapshotPath(relative)) throw new Error(`Unsafe snapshot path: ${relative}.`);
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    if (buffer.length > MAX_FILE_BYTES) {
      conflicts.push({ kind: "snapshot", name: relative, reason: "File exceeds the 1 MiB backup limit." });
      return;
    }
    const text = textIfUtf8(buffer);
    if (text !== null && credentialLines(text).length > 0) {
      conflicts.push({ kind: "snapshot", name: relative, reason: `Possible hard-coded credential in ${source}; backup refused.` });
      return;
    }
    files.set(relative, { path: relative, content: buffer.toString("base64"), sha256: sha256(buffer) });
  };
  for (const [name, variants] of groupByName2(report.inventory.skills)) {
    if (!SKILL_NAME.test(name) || new Set(variants.map((item) => item.treeDigest ?? item.digest)).size !== 1) {
      conflicts.push({ kind: "skill", name, reason: "Invalid skill name or differing skill trees; backup refused." });
      continue;
    }
    const chosen = variants.find((item) => item.platform === "portable") ?? variants[0];
    const directory = path10.dirname(chosen.absolutePath);
    for (const absolute of await treeFiles(directory)) {
      const relative = normalizePath(path10.relative(directory, absolute));
      add(`.agents/skills/${name}/${relative}`, await readFile7(absolute), normalizePath(path10.relative(root, absolute)));
    }
  }
  for (const [name, variants] of groupByName2(report.inventory.agents)) {
    if (!SAFE_AGENT_NAME.test(name) || new Set(variants.map((item) => item.digest)).size !== 1) {
      conflicts.push({ kind: "agent", name, reason: "Invalid agent name or differing agent definitions; backup refused." });
      continue;
    }
    const chosen = variants.find((item) => item.platform === "portable") ?? variants[0];
    add(`.agents/agents/${name}.md`, portableAgentContent(chosen), chosen.source);
  }
  if (!skipMcp) {
    const mcp = {};
    for (const [name, variants] of groupByName2(report.inventory.mcpServers)) {
      if (new Set(variants.map((item) => canonicalJson(item.definition))).size !== 1) {
        conflicts.push({ kind: "mcp", name, reason: "Differing MCP definitions; backup refused." });
        continue;
      }
      const field = unsafeCredentialField(variants[0].definition);
      if (field) {
        conflicts.push({ kind: "mcp", name, reason: `Literal credential-like ${field} value; use an environment or vault reference.` });
        continue;
      }
      mcp[name] = variants[0].definition;
    }
    if (Object.keys(mcp).length > 0) add(".agents/mcp.json", `${JSON.stringify({ mcpServers: mcp }, null, 2)}
`, "MCP definitions");
  }
  if (instructions) add("AGENTS.md", instructions.content.endsWith("\n") ? instructions.content : `${instructions.content}
`, instructions.source);
  const persona = path10.join(root, ".agents", "persona.md");
  try {
    if ((await lstat2(persona)).isFile()) add(".agents/persona.md", await readFile7(persona), ".agents/persona.md");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  add("agentplaybook.json", `${JSON.stringify(manifest, null, 2)}
`, "manifest");
  const snapshot = { format: SNAPSHOT_FORMAT, files: [...files.values()].sort((a, b) => a.path.localeCompare(b.path)) };
  if (conflicts.length > 0) return { snapshot: null, conflicts };
  validateSnapshot(snapshot);
  return { snapshot, digest: snapshotDigest(snapshot), conflicts };
}
async function planSnapshotRestore(root, snapshot, { skillsOnly = false } = {}) {
  validateSnapshot(snapshot);
  const actions = [];
  const conflicts = [];
  for (const file of snapshot.files) {
    if (skillsOnly && !file.path.startsWith(".agents/skills/")) continue;
    const absolute = await assertSafeDestination(root, file.path);
    const content = Buffer.from(file.content, "base64");
    let existing = null;
    try {
      existing = await readFile7(absolute);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    if (existing === null) actions.push({ kind: "snapshot-file", action: "create", name: file.path, path: file.path, content });
    else if (!existing.equals(content)) conflicts.push({ kind: "snapshot-file", name: file.path, reason: `Local ${file.path} differs from the central backup.` });
  }
  return { actions, conflicts };
}
async function assertSafeDestination(root, relative) {
  if (!validSnapshotPath(relative)) throw new Error(`Unsafe restore path: ${relative}.`);
  const base = path10.resolve(root);
  let current = base;
  for (const segment of relative.split("/")) {
    current = path10.join(current, segment);
    const inside = path10.relative(base, current);
    if (inside.startsWith("..") || path10.isAbsolute(inside)) throw new Error(`Restore path escapes its root: ${relative}.`);
    try {
      const stat3 = await lstat2(current);
      if (stat3.isSymbolicLink()) throw new Error(`Restore path passes through a symlink: ${relative}.`);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  return current;
}

// src/text.js
function trimEndCharacters(value, characters) {
  let end = value.length;
  while (end > 0 && characters.includes(value[end - 1])) end--;
  return value.slice(0, end);
}

// src/plugin-package.js
var PLUGIN_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
var MCP_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json";
var PLUGIN_NAME = /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/;
function pluginName(value) {
  const slug = trimEndCharacters(String(value).toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/-+/g, "-").replace(/\.+/g, ".").replace(/^[.-]+/, "").slice(0, 64), ".-");
  return PLUGIN_NAME.test(slug) ? slug : "agent-playbook";
}
function portablePluginManifest({ name, version = "1.0.0", description, author, homepage, repository, license, keywords, extensions } = {}) {
  return {
    $schema: PLUGIN_SCHEMA,
    name: pluginName(name ?? "agent-playbook"),
    version: String(version),
    ...description ? { description } : {},
    ...author ? { author } : {},
    ...homepage ? { homepage } : {},
    ...repository ? { repository } : {},
    ...license ? { license } : {},
    ...keywords?.length ? { keywords } : {},
    ...extensions && Object.keys(extensions).length ? { extensions } : {}
  };
}
function portableMcpConfig(mcpServers) {
  return { $schema: MCP_SCHEMA, mcpServers };
}

// src/agent-plugins.js
var PLUGIN_NAME2 = /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/;
var SECRET_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
var REF_PATTERNS = [/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, /(?<![\w$])\$([A-Za-z_][A-Za-z0-9_]*)/g, /env:([A-Za-z_][A-Za-z0-9_]*)/g];
function canonicalize2(value) {
  if (Array.isArray(value)) return value.map(canonicalize2);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize2(value[key])]));
  }
  return value;
}
function sameJson(left, right) {
  return JSON.stringify(canonicalize2(left)) === JSON.stringify(canonicalize2(right));
}
function groupBy2(items, keyFor) {
  const groups = /* @__PURE__ */ new Map();
  for (const item of items) {
    const key = keyFor(item);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return groups;
}
function slugify2(value) {
  return pluginName(value);
}
async function readJsonIfExists(file) {
  try {
    return JSON.parse(await readFile8(file, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw new Error(`Cannot read ${normalizePath(file)}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
async function readIfExists2(file) {
  try {
    return await readFile8(file);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
async function filesBelow(root) {
  const result = [];
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    let entries;
    try {
      entries = await readdir5(current, { withFileTypes: true });
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const absolute = path11.join(current, entry.name);
      if (entry.isDirectory()) queue.push(absolute);
      else if (entry.isFile()) result.push(absolute);
    }
  }
  return result;
}
async function addAction(actions, conflicts, root, relative, content, from) {
  const absolutePath = path11.join(root, ...relative.split("/"));
  const existing = await readIfExists2(absolutePath);
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  if (existing?.equals(buffer)) return;
  if (existing !== null) {
    conflicts.push({ kind: "file", name: relative, reason: "A different file already exists and was not overwritten.", sources: [from, relative].filter(Boolean) });
    return;
  }
  actions.push({ kind: "plugin-file", action: "create", path: relative, absolutePath, content: buffer, from });
}
function referencesIn(value) {
  const found = /* @__PURE__ */ new Set();
  if (typeof value !== "string") return found;
  for (const pattern of REF_PATTERNS) {
    for (const match of value.matchAll(pattern)) {
      if (match[1] !== "PLUGIN_ROOT" && match[1] !== "PLUGIN_DATA") found.add(match[1]);
    }
  }
  return found;
}
function referencesBelow(value, found = /* @__PURE__ */ new Set()) {
  if (typeof value === "string") for (const name of referencesIn(value)) found.add(name);
  else if (Array.isArray(value)) for (const item of value) referencesBelow(item, found);
  else if (value && typeof value === "object") for (const item of Object.values(value)) referencesBelow(item, found);
  return found;
}
function exportServer(server, bindings) {
  const definition = structuredClone(server.definition);
  const unsafe = unsafeCredentialField(definition);
  if (unsafe) return { error: `literal credential-like ${unsafe} value; use a reference` };
  const allowed = server.transport === "stdio" ? /* @__PURE__ */ new Set(["command", "args", "env", "cwd"]) : /* @__PURE__ */ new Set(["url", "headers"]);
  const unsupported = Object.keys(definition).filter((key) => !allowed.has(key));
  if (unsupported.length > 0) return { error: `unsupported keys: ${unsupported.join(", ")}` };
  for (const field of ["env", "headers"]) {
    if (!definition[field] || typeof definition[field] !== "object" || Array.isArray(definition[field])) continue;
    for (const [key, template] of Object.entries(definition[field])) {
      const names = referencesIn(template);
      if (names.size === 0) continue;
      delete definition[field][key];
      for (const name of names) bindings.push({ name, server: server.name, path: [field, key], template });
    }
    if (Object.keys(definition[field]).length === 0) delete definition[field];
  }
  const unbound = referencesBelow(definition);
  if (unbound.size > 0) return { error: `secret references outside env/headers cannot be bound (${[...unbound].join(", ")})` };
  if (server.transport === "stdio") {
    if (typeof definition.command !== "string" || !definition.command) return { error: "stdio server has no command" };
    return { definition: { type: "stdio", ...definition } };
  }
  if (server.transport !== "http" && server.transport !== "sse") return { error: `unknown transport '${server.transport}'` };
  if (typeof definition.url !== "string" || !definition.url) return { error: "remote server has no URL" };
  return { definition: { type: server.transport === "sse" ? "sse" : "streamable-http", ...definition } };
}
function secretExtension(manifestSecrets, bindings) {
  const byName = /* @__PURE__ */ new Map();
  for (const secret of manifestSecrets ?? []) {
    if (!SECRET_NAME.test(secret.name)) continue;
    byName.set(secret.name, { name: secret.name, ref: secret.ref, required: secret.required !== false, bindings: [] });
  }
  for (const binding of bindings) {
    const secret = byName.get(binding.name) ?? { name: binding.name, ref: `env:${binding.name}`, required: true, bindings: [] };
    secret.bindings.push({ server: binding.server, path: binding.path, template: binding.template });
    byName.set(binding.name, secret);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
async function planPluginExport(root, { output } = {}) {
  const projectRoot = path11.resolve(root);
  const outputRoot = path11.resolve(output ?? path11.join(projectRoot, ".agentplaybooks", "plugin"));
  const report = await runDoctor(projectRoot);
  const playbook = await readJsonIfExists(path11.join(projectRoot, "agentplaybook.json"));
  const actions = [];
  const conflicts = [];
  const skillGroups = groupBy2(report.inventory.skills, (item) => item.name);
  for (const [name, variants] of skillGroups) {
    if (!SAFE_AGENT_NAME.test(name)) {
      conflicts.push({ kind: "skill", name, reason: "Skill name is not a safe Agent Skills directory name.", sources: variants.map((item) => item.source) });
      continue;
    }
    if (new Set(variants.map((item) => item.treeDigest ?? item.digest)).size > 1) {
      conflicts.push({ kind: "skill", name, reason: "Skill definitions drift across platforms.", sources: variants.map((item) => item.source) });
      continue;
    }
    const sourceRoot = path11.dirname(variants[0].absolutePath);
    const members = await filesBelow(sourceRoot);
    let unsafeResource = null;
    for (const file of members) {
      const content = await readFile8(file);
      if (content.includes(0)) continue;
      try {
        if (credentialLines(new TextDecoder("utf-8", { fatal: true }).decode(content)).length > 0) {
          unsafeResource = normalizePath(path11.relative(sourceRoot, file));
          break;
        }
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
      }
    }
    if (unsafeResource) {
      conflicts.push({ kind: "skill", name, reason: `Possible literal credential in ${unsafeResource}; export refused.`, sources: [variants[0].source] });
      continue;
    }
    for (const file of members) {
      const relative = normalizePath(path11.relative(sourceRoot, file));
      await addAction(actions, conflicts, outputRoot, `skills/${name}/${relative}`, await readFile8(file), variants[0].source);
    }
  }
  const agentGroups = groupBy2(report.inventory.agents, (item) => item.name);
  for (const [name, variants] of agentGroups) {
    if (!SAFE_AGENT_NAME.test(name)) {
      conflicts.push({ kind: "agent", name, reason: "Agent name is not a safe portable file name.", sources: variants.map((item) => item.source) });
      continue;
    }
    if (new Set(variants.map((item) => item.digest)).size > 1) {
      conflicts.push({ kind: "agent", name, reason: "Custom agent definitions drift across platforms.", sources: variants.map((item) => item.source) });
      continue;
    }
    const canonical = variants.find((item) => item.platform === "portable") ?? variants[0];
    await addAction(actions, conflicts, outputRoot, `ai.agentplaybooks/agents/${name}.md`, portableAgentContent(canonical), canonical.source);
    await addAction(actions, conflicts, outputRoot, `com.github.copilot/agents/${name}.agent.md`, serializeAgent(canonical, "copilot"), canonical.source);
  }
  const mcpServers = {};
  const bindings = [];
  const mcpGroups = groupBy2(report.inventory.mcpServers, (item) => item.name);
  const secretSources = new Set(report.findings.filter((item) => item.code === "secret.hardcoded").map((item) => item.source));
  for (const [name, variants] of mcpGroups) {
    if (variants.some((item) => secretSources.has(item.source))) {
      conflicts.push({ kind: "mcp", name, reason: "The source contains a possible literal credential; export was refused.", sources: variants.map((item) => item.source) });
      continue;
    }
    if (new Set(variants.map((item) => JSON.stringify(canonicalize2(item.definition)))).size > 1) {
      conflicts.push({ kind: "mcp", name, reason: "MCP definitions drift across platforms.", sources: variants.map((item) => item.source) });
      continue;
    }
    const converted = exportServer(variants[0], bindings);
    if (converted.error) {
      conflicts.push({ kind: "mcp", name, reason: `Cannot represent this server in Agent Plugins 1.0: ${converted.error}.`, sources: variants.map((item) => item.source) });
      continue;
    }
    mcpServers[name] = converted.definition;
  }
  if (Object.keys(mcpServers).length > 0) {
    await addAction(actions, conflicts, outputRoot, "mcp.json", `${JSON.stringify(portableMcpConfig(mcpServers), null, 2)}
`, "MCP inventory");
  }
  const secrets = secretExtension(playbook?.spec?.secrets, bindings);
  const plugin = portablePluginManifest({
    name: slugify2(playbook?.metadata?.name ?? path11.basename(projectRoot)),
    version: playbook?.metadata?.labels?.version ?? "1.0.0",
    description: playbook?.metadata?.description,
    ...secrets.length > 0 ? { extensions: { "ai.agentplaybooks": { secrets } } } : {}
  });
  await addAction(actions, conflicts, outputRoot, "plugin.json", `${JSON.stringify(plugin, null, 2)}
`, "agentplaybook.json");
  actions.sort((a, b) => a.path.localeCompare(b.path));
  return { kind: "export", root: projectRoot, output: outputRoot, plugin, actions, conflicts };
}
function validatePluginManifest(value, conflicts = []) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("plugin.json must be a JSON object.");
  const allowed = /* @__PURE__ */ new Set(["$schema", "name", "version", "description", "author", "homepage", "repository", "license", "keywords", "extensions"]);
  const extra = Object.keys(value).filter((key) => !allowed.has(key));
  for (const field of extra) {
    conflicts.push({ kind: "manifest", name: field, reason: "Unknown plugin.json field was ignored as required by Agent Plugins 1.0.", sources: ["plugin.json"] });
  }
  if (value.$schema !== PLUGIN_SCHEMA) throw new Error(`plugin.json must target Agent Plugins 1.0 (${PLUGIN_SCHEMA}).`);
  if (typeof value.name !== "string" || value.name.length > 64 || !PLUGIN_NAME2.test(value.name)) throw new Error("plugin.json has an invalid Agent Plugins name.");
  let extensions = value.extensions;
  if (extensions !== void 0 && (!extensions || typeof extensions !== "object" || Array.isArray(extensions))) {
    conflicts.push({ kind: "manifest", name: "extensions", reason: "Non-object extensions field was ignored as required by Agent Plugins 1.0.", sources: ["plugin.json"] });
    extensions = void 0;
  }
  for (const field of ["version", "description", "homepage", "repository", "license"]) {
    if (value[field] !== void 0 && typeof value[field] !== "string") throw new Error(`plugin.json '${field}' must be a string.`);
  }
  if (value.keywords !== void 0 && (!Array.isArray(value.keywords) || value.keywords.some((item) => typeof item !== "string"))) throw new Error("plugin.json keywords must be strings.");
  if (value.author !== void 0) {
    if (!value.author || typeof value.author !== "object" || Array.isArray(value.author)) throw new Error("plugin.json author must be an object.");
    if (Object.keys(value.author).some((key) => !["name", "email", "url"].includes(key)) || Object.values(value.author).some((item) => typeof item !== "string")) throw new Error("plugin.json author does not match the Agent Plugins schema.");
  }
  return { ...Object.fromEntries(Object.entries(value).filter(([key]) => allowed.has(key) && key !== "extensions")), ...extensions ? { extensions } : {} };
}
function assertStringMap(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.values(value).some((item) => typeof item !== "string")) {
    throw new Error(`${label} must map strings to strings.`);
  }
}
async function validateMcpDocument(value, pluginRoot, conflicts = []) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("mcp.json must be a JSON object.");
  if (value.$schema !== MCP_SCHEMA) throw new Error(`mcp.json must target Agent Plugins 1.0 (${MCP_SCHEMA}).`);
  if (!value.mcpServers || typeof value.mcpServers !== "object" || Array.isArray(value.mcpServers)) throw new Error("mcp.json must contain mcpServers.");
  if (Object.keys(value).some((key) => key !== "$schema" && key !== "mcpServers")) throw new Error("mcp.json contains fields outside the Agent Plugins 1.0 schema.");
  const validServers = {};
  for (const [name, server] of Object.entries(value.mcpServers)) {
    try {
      await validateMcpServer(name, server, pluginRoot);
      validServers[name] = server;
    } catch (error) {
      conflicts.push({ kind: "mcp", name, reason: `${error instanceof Error ? error.message : String(error)} Skipped this server, retaining other plugin components.`, sources: ["mcp.json"] });
    }
  }
  return { $schema: value.$schema, mcpServers: validServers };
}
async function validatePackagePath(pluginRoot, value, label) {
  const absolute = path11.resolve(pluginRoot, value);
  const relative = path11.relative(pluginRoot, absolute);
  if (relative === ".." || relative.startsWith(`..${path11.sep}`) || path11.isAbsolute(relative)) {
    throw new Error(`${label} escapes the plugin root.`);
  }
  try {
    const resolvedRoot = await realpath(pluginRoot);
    const resolved = await realpath(absolute);
    const resolvedRelative = path11.relative(resolvedRoot, resolved);
    if (resolvedRelative === ".." || resolvedRelative.startsWith(`..${path11.sep}`) || path11.isAbsolute(resolvedRelative)) {
      throw new Error(`${label} resolves outside the plugin root.`);
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}
async function validateMcpServer(name, server, pluginRoot) {
  if (!server || typeof server !== "object" || Array.isArray(server)) throw new Error(`MCP server '${name}' must be an object.`);
  const stdio = server.type === "stdio";
  const remote = server.type === "streamable-http" || server.type === "sse";
  if (!stdio && !remote) throw new Error(`MCP server '${name}' has an unsupported type.`);
  const allowed = stdio ? /* @__PURE__ */ new Set(["type", "command", "args", "env", "cwd"]) : /* @__PURE__ */ new Set(["type", "url", "headers"]);
  if (Object.keys(server).some((key) => !allowed.has(key))) throw new Error(`MCP server '${name}' has fields outside its Agent Plugins schema.`);
  if (stdio && (typeof server.command !== "string" || !server.command)) throw new Error(`MCP server '${name}' has no command.`);
  if (stdio) {
    if (/\s|:/.test(server.command) || server.command.includes("\\")) throw new Error(`MCP server '${name}' command is not one executable token.`);
    if (server.command.startsWith("./")) await validatePackagePath(pluginRoot, server.command, `MCP server '${name}' command`);
    else if (server.command.includes("/") || server.command.startsWith(".")) throw new Error(`MCP server '${name}' command must be bare or plugin-relative.`);
  }
  if (remote && (typeof server.url !== "string" || !server.url)) throw new Error(`MCP server '${name}' has no URL.`);
  if (stdio && server.args !== void 0 && (!Array.isArray(server.args) || server.args.some((item) => typeof item !== "string"))) throw new Error(`MCP server '${name}' args must be strings.`);
  if (stdio && server.env !== void 0) {
    assertStringMap(server.env, `MCP server '${name}' env`);
    if (server.env.PLUGIN_ROOT !== void 0 || server.env.PLUGIN_DATA !== void 0) throw new Error(`MCP server '${name}' cannot override PLUGIN_ROOT or PLUGIN_DATA.`);
  }
  if (stdio && server.cwd !== void 0) {
    if (typeof server.cwd !== "string" || server.cwd.includes("\\") || !/^(?:\.\/|\$\{PLUGIN_ROOT\}(?:\/|$)|\$\{PLUGIN_DATA\}(?:\/|$))/.test(server.cwd) || server.cwd.split("/").includes("..")) {
      throw new Error(`MCP server '${name}' cwd is not contained in the plugin or plugin data directory.`);
    }
    if (server.cwd.startsWith("./") || server.cwd.startsWith("${PLUGIN_ROOT}")) {
      const relativeCwd = server.cwd.startsWith("./") ? server.cwd : `.${server.cwd.slice("${PLUGIN_ROOT}".length) || "/"}`;
      await validatePackagePath(pluginRoot, relativeCwd, `MCP server '${name}' cwd`);
    }
  }
  if (remote) {
    if (server.headers !== void 0) assertStringMap(server.headers, `MCP server '${name}' headers`);
    const names = /* @__PURE__ */ new Set();
    for (const [header, value] of Object.entries(server.headers ?? {})) {
      const lower = header.toLowerCase();
      if (names.has(lower)) throw new Error(`MCP server '${name}' repeats a header name.`);
      names.add(lower);
      try {
        new Headers([[header, value]]);
      } catch {
        throw new Error(`MCP server '${name}' has an invalid HTTP header.`);
      }
      if (/^(?:authorization|proxy-authorization|cookie|x-api-key)$/i.test(header)) {
        throw new Error(`MCP server '${name}' embeds a credential header; use host-managed authentication.`);
      }
    }
    let url;
    try {
      url = new URL(server.url);
    } catch {
      throw new Error(`MCP server '${name}' URL is invalid.`);
    }
    const loopback = url.hostname === "localhost" || url.hostname === "[::1]" || /^127(?:\.\d{1,3}){3}$/.test(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) throw new Error(`MCP server '${name}' must use HTTPS outside loopback.`);
    if (url.username || url.password || url.hash) throw new Error(`MCP server '${name}' URL contains credentials or a fragment.`);
  }
}
function importedSecrets(plugin, conflicts = []) {
  const extension = plugin.extensions?.["ai.agentplaybooks"];
  if (extension !== void 0 && (!extension || typeof extension !== "object" || Array.isArray(extension))) {
    conflicts.push({ kind: "extension", name: "ai.agentplaybooks", reason: "Invalid AgentPlaybooks extension was ignored.", sources: ["plugin.json"] });
    return [];
  }
  const secrets = extension?.secrets ?? [];
  if (!Array.isArray(secrets)) throw new Error("ai.agentplaybooks.secrets must be an array.");
  for (const secret of secrets) {
    if (!secret || !SECRET_NAME.test(secret.name) || typeof secret.ref !== "string") throw new Error("AgentPlaybooks secret declarations need a valid name and ref.");
    if (!/^[a-z][a-z0-9+.-]*:[^\s]+$/i.test(secret.ref)) throw new Error(`Secret '${secret.name}' must use a named reference scheme such as env: or vault:.`);
    if (secret.bindings !== void 0 && !Array.isArray(secret.bindings)) throw new Error(`Bindings for '${secret.name}' must be an array.`);
    for (const binding of secret.bindings ?? []) {
      if (typeof binding?.template !== "string" || !referencesIn(binding.template).has(secret.name)) {
        throw new Error(`Binding template for '${secret.name}' must contain a reference to that secret.`);
      }
    }
  }
  return secrets;
}
function setBinding(definitions, binding) {
  const server = definitions[binding.server];
  if (!server || !Array.isArray(binding.path) || binding.path.length !== 2 || !["env", "headers"].includes(binding.path[0])) {
    throw new Error(`Secret binding for '${binding.server}' has an invalid target path.`);
  }
  if (typeof binding.path[1] !== "string" || typeof binding.template !== "string") throw new Error(`Secret binding for '${binding.server}' is incomplete.`);
  server[binding.path[0]] ??= {};
  server[binding.path[0]][binding.path[1]] = binding.template;
}
function nativeServers(mcp, secrets) {
  const definitions = {};
  for (const [name, server] of Object.entries(mcp?.mcpServers ?? {})) {
    const { type, ...definition } = structuredClone(server);
    definitions[name] = definition;
  }
  for (const secret of secrets) for (const binding of secret.bindings ?? []) setBinding(definitions, binding);
  return definitions;
}
async function mergedPortableMcp(root, definitions, conflicts) {
  if (Object.keys(definitions).length === 0) return null;
  const relative = ".agents/mcp.json";
  const absolutePath = path11.join(root, ".agents", "mcp.json");
  const current = await readJsonIfExists(absolutePath) ?? { mcpServers: {} };
  if (!current.mcpServers || typeof current.mcpServers !== "object" || Array.isArray(current.mcpServers)) throw new Error(`${relative} has no mcpServers object.`);
  const added = [];
  for (const [name, definition] of Object.entries(definitions)) {
    if (current.mcpServers[name] && !sameJson(current.mcpServers[name], definition)) {
      conflicts.push({ kind: "mcp", name, reason: "The portable store already has a different server definition.", sources: [relative, "mcp.json"] });
      continue;
    }
    if (!current.mcpServers[name]) {
      current.mcpServers[name] = definition;
      added.push(name);
    }
  }
  if (added.length === 0) return null;
  return { kind: "mcp-config", action: await readIfExists2(absolutePath) === null ? "create" : "merge", path: relative, absolutePath, content: Buffer.from(`${JSON.stringify(current, null, 2)}
`), servers: added };
}
async function planPluginImport(pluginDirectory, root) {
  const pluginRoot = path11.resolve(pluginDirectory);
  const projectRoot = path11.resolve(root);
  const actions = [];
  const conflicts = [];
  const plugin = validatePluginManifest(await readJsonIfExists(path11.join(pluginRoot, "plugin.json")), conflicts);
  let mcp = null;
  try {
    const mcpRaw = await readJsonIfExists(path11.join(pluginRoot, "mcp.json"));
    mcp = mcpRaw === null ? null : await validateMcpDocument(mcpRaw, pluginRoot, conflicts);
  } catch (error) {
    conflicts.push({ kind: "mcp", name: "mcp.json", reason: `${error instanceof Error ? error.message : String(error)} MCP was disabled; other components remain available.`, sources: ["mcp.json"] });
  }
  const secrets = importedSecrets(plugin, conflicts);
  const skillsRoot = path11.join(pluginRoot, "skills");
  const skillFiles2 = await filesBelow(skillsRoot);
  const relativeSkillFiles = skillFiles2.map((file) => normalizePath(path11.relative(skillsRoot, file)));
  const invalidSkills = /* @__PURE__ */ new Set();
  for (const directory of new Set(relativeSkillFiles.map((relative) => relative.split("/")[0]))) {
    if (relativeSkillFiles.includes(`${directory}/SKILL.md`)) continue;
    invalidSkills.add(directory);
    conflicts.push({ kind: "skill", name: directory, reason: "No SKILL.md at the skill root; skipped this skill.", sources: [`skills/${directory}`] });
  }
  const pluginReport = await runDoctor(pluginRoot);
  for (const finding2 of pluginReport.findings) {
    if (!["high", "critical"].includes(finding2.severity) || !finding2.code.startsWith("skill.")) continue;
    const match = finding2.source.match(/(?:^|\/)skills\/([^/]+)\/SKILL\.md$/);
    if (!match) continue;
    invalidSkills.add(match[1]);
    conflicts.push({ kind: "skill", name: match[1], reason: `Invalid skill (${finding2.code}); skipped this skill.`, sources: [finding2.source] });
  }
  for (const file of skillFiles2) {
    const relative = normalizePath(path11.relative(skillsRoot, file));
    const [skillName] = relative.split("/");
    if (invalidSkills.has(skillName)) continue;
    await addAction(actions, conflicts, projectRoot, `.agents/skills/${skillName}/${relative.split("/").slice(1).join("/")}`, await readFile8(file), `skills/${relative}`);
  }
  const canonicalAgentRoot = path11.join(pluginRoot, "ai.agentplaybooks", "agents");
  const canonicalFiles = (await filesBelow(canonicalAgentRoot)).filter((file) => file.toLowerCase().endsWith(".md"));
  const agentRoot = canonicalFiles.length > 0 ? canonicalAgentRoot : path11.join(pluginRoot, "com.github.copilot", "agents");
  for (const file of (canonicalFiles.length > 0 ? canonicalFiles : await filesBelow(agentRoot)).filter((item) => item.toLowerCase().endsWith(".md"))) {
    const filename = path11.basename(file);
    const name = filename.toLowerCase().endsWith(".agent.md") ? filename.slice(0, -".agent.md".length) : path11.basename(filename, ".md");
    const source = normalizeText(await readFile8(file, "utf8"));
    const parsed = parseAgentDefinition({ source: `.agents/agents/${name}.md`, platform: "portable", content: source, absolutePath: file, digest: "" });
    if (!parsed.valid || !SAFE_AGENT_NAME.test(parsed.name) || !parsed.description || !parsed.prompt.trim()) {
      conflicts.push({ kind: "agent", name, reason: "Plugin custom agent is invalid and was not imported.", sources: [normalizePath(path11.relative(pluginRoot, file))] });
      continue;
    }
    await addAction(actions, conflicts, projectRoot, `.agents/agents/${parsed.name}.md`, portableAgentContent(parsed), normalizePath(path11.relative(pluginRoot, file)));
  }
  const mcpAction = await mergedPortableMcp(projectRoot, nativeServers(mcp, secrets), conflicts);
  if (mcpAction) actions.push(mcpAction);
  actions.sort((a, b) => a.path.localeCompare(b.path));
  return { kind: "import", root: projectRoot, pluginRoot, plugin, secrets, actions, conflicts, refreshManifest: true };
}
async function atomicWrite3(action) {
  await mkdir5(path11.dirname(action.absolutePath), { recursive: true });
  const temp = path11.join(path11.dirname(action.absolutePath), `.${path11.basename(action.absolutePath)}.${process.pid}.tmp`);
  await writeFile5(temp, action.content, { mode: 384 });
  await rename5(temp, action.absolutePath);
}
async function applyPluginPlan(plan) {
  if (plan.kind === "export" && plan.conflicts.length > 0) {
    throw new Error("Refusing an incomplete Agent Plugins export: resolve plan conflicts first.");
  }
  const written = [];
  const backups = [];
  const backupRoot = path11.join(plan.root, ".agentplaybooks", "backups", (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-"));
  for (const action of plan.actions) {
    if (plan.kind === "import" && action.action === "merge") {
      const backup = path11.join(backupRoot, action.path.split("/").join("__"));
      await mkdir5(path11.dirname(backup), { recursive: true, mode: 448 });
      await copyFile3(action.absolutePath, backup);
      backups.push(backup);
    }
    await atomicWrite3(action);
    written.push(action.path);
  }
  if (plan.kind === "import") {
    const syncPlan = await planSync(plan.root);
    const merged = new Map(syncPlan.manifest.spec.secrets.map((secret) => [secret.name, secret]));
    for (const secret of plan.secrets) merged.set(secret.name, { name: secret.name, ref: secret.ref, required: secret.required !== false });
    syncPlan.manifest.spec.secrets = [...merged.values()].sort((a, b) => a.name.localeCompare(b.name));
    syncPlan.fileActions = [];
    const comparable = (value) => {
      if (!value) return value;
      const copy = structuredClone(value);
      delete copy.metadata?.generatedAt;
      return copy;
    };
    syncPlan.manifestChanged = !syncPlan.existing || !sameJson(comparable(syncPlan.existing), comparable(syncPlan.manifest));
    syncPlan.changed = syncPlan.manifestChanged;
    const result = await applySync(syncPlan);
    if (result.applied) {
      written.push("agentplaybook.json");
      if (result.backupPath) backups.push(result.backupPath);
    }
  }
  return { applied: written.length > 0, written, backups };
}
function publicPluginPlan(plan) {
  return {
    kind: plan.kind,
    root: plan.root,
    ...plan.output ? { output: plan.output } : { pluginRoot: plan.pluginRoot },
    plugin: { name: plan.plugin.name, version: plan.plugin.version ?? null },
    actions: plan.actions.map(({ content, absolutePath, ...action }) => action),
    conflicts: plan.conflicts,
    ...plan.kind === "import" ? { refreshManifest: true, secrets: plan.secrets.map(({ bindings, ...secret }) => ({ ...secret, bindingCount: bindings?.length ?? 0 })) } : {}
  };
}
function printPluginPlan(plan) {
  console.log(`Agent Plugins ${plan.kind} plan for '${plan.plugin.name}':`);
  if (plan.kind === "export") console.log(`  output: ${plan.output}`);
  else console.log(`  source: ${plan.pluginRoot}`);
  for (const action of plan.actions) console.log(`  ${action.action} ${action.path}`);
  if (plan.kind === "import") console.log("  refresh agentplaybook.json (secret references only; never values)");
  for (const item of plan.conflicts) console.log(`  [conflict] ${item.kind} '${item.name}': ${item.reason}`);
  if (plan.actions.length === 0 && plan.conflicts.length === 0) console.log("  already in sync");
  console.log("No files have been changed. Run again with --apply to write these changes.");
}

// src/hermes-distribution.js
import { mkdir as mkdir7, readFile as readFile10, readdir as readdir7, rename as rename7, writeFile as writeFile7 } from "node:fs/promises";
import path13 from "node:path";

// src/remote.js
import { chmod as chmod2, mkdir as mkdir6, readdir as readdir6, readFile as readFile9, rename as rename6, writeFile as writeFile6 } from "node:fs/promises";
import os5 from "node:os";
import path12 from "node:path";
var import_yaml5 = __toESM(require_dist(), 1);
var DEFAULT_BASE_URL = "https://agentplaybooks.ai";
var LINK_FILE = [".agentplaybooks", "remote.json"];
var UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var SAFE_SKILL_NAME2 = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
var SKILL_FILE_DIRECTORIES = ["scripts", "references", "assets", "examples", "templates"];
var SAFE_SKILL_FILE = new RegExp(
  `^(?:(?:${SKILL_FILE_DIRECTORIES.join("|")})/)?[A-Za-z0-9][A-Za-z0-9._-]*$`
);
var MAX_SKILL_FILE_NAME = 100;
var MAX_SKILL_FILE_BYTES = 262144;
function isSafeSkillFile(filename) {
  if (typeof filename !== "string" || filename.length === 0) return false;
  if (filename.length > MAX_SKILL_FILE_NAME) return false;
  if (filename.includes("..") || filename.startsWith("/") || filename.includes("\\")) return false;
  if (filename === "SKILL.md") return false;
  return SAFE_SKILL_FILE.test(filename);
}
function resolveBaseUrl(flagUrl, env = process.env) {
  const url = flagUrl || env.AGENTPLAYBOOKS_URL || DEFAULT_BASE_URL;
  return trimEndCharacters(url, "/");
}
function credentialsPath(homedir = os5.homedir()) {
  return path12.join(homedir, ".agentplaybooks", "credentials.json");
}
async function loadCredentials(homedir) {
  try {
    return JSON.parse(await readFile9(credentialsPath(homedir), "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return { version: 1, remotes: {} };
    throw new Error(`Cannot read stored credentials: ${error instanceof Error ? error.message : String(error)}`);
  }
}
async function writePrivateJson(filePath, value) {
  await mkdir6(path12.dirname(filePath), { recursive: true, mode: 448 });
  const tempPath = path12.join(path12.dirname(filePath), `.${path12.basename(filePath)}.${process.pid}.tmp`);
  await writeFile6(tempPath, `${JSON.stringify(value, null, 2)}
`, { encoding: "utf8", mode: 384 });
  await rename6(tempPath, filePath);
  await chmod2(filePath, 384).catch(() => {
  });
}
async function saveCredentials(credentials, homedir) {
  await writePrivateJson(credentialsPath(homedir), credentials);
}
async function saveApiKey(url, apiKey, homedir) {
  const credentials = await loadCredentials(homedir);
  credentials.remotes[url] = { ...credentials.remotes[url] ?? {}, apiKey };
  await writePrivateJson(credentialsPath(homedir), credentials);
}
async function removeApiKey(url, homedir) {
  const credentials = await loadCredentials(homedir);
  if (!credentials.remotes[url]) return false;
  delete credentials.remotes[url];
  await writePrivateJson(credentialsPath(homedir), credentials);
  return true;
}
async function resolveApiKey(url, { env = process.env, homedir } = {}) {
  if (env.AGENTPLAYBOOKS_API_KEY) return env.AGENTPLAYBOOKS_API_KEY;
  const credentials = await loadCredentials(homedir);
  return credentials.remotes[url]?.apiKey ?? null;
}
async function request(url, requestPath, { method = "GET", apiKey, body, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${url}${requestPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...body !== void 0 ? { "Content-Type": "application/json" } : {}
    },
    ...body !== void 0 ? { body: JSON.stringify(body) } : {}
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
  }
  if (!response.ok) {
    const message = payload?.error || `HTTP ${response.status}`;
    const error = new Error(`${method} ${requestPath} failed: ${message}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}
async function verifyApiKey(url, apiKey, { fetchImpl } = {}) {
  await request(url, "/api/manage/playbooks", { apiKey, fetchImpl });
}
async function listPlaybooks(url, apiKey, { fetchImpl } = {}) {
  return await request(url, "/api/manage/playbooks", { apiKey, fetchImpl }) ?? [];
}
async function listBackups(url, apiKey, guid, { fetchImpl } = {}) {
  return await request(url, `/api/manage/backups/${encodeURIComponent(guid)}?list=1`, { apiKey, fetchImpl }) ?? [];
}
async function getPlaybook(url, apiKey, id, { fetchImpl } = {}) {
  return request(url, `/api/manage/playbooks/${id}`, { apiKey, fetchImpl });
}
async function resolvePlaybook(url, apiKey, ref, { fetchImpl } = {}) {
  if (UUID_PATTERN.test(ref)) return getPlaybook(url, apiKey, ref, { fetchImpl });
  const playbooks = await listPlaybooks(url, apiKey, { fetchImpl });
  const match = playbooks.find((playbook) => playbook.guid === ref);
  if (!match) throw new Error(`No accessible playbook with GUID '${ref}'. Run 'agentplaybooks playbooks' to list yours.`);
  return getPlaybook(url, apiKey, match.id, { fetchImpl });
}
function linkPath(root) {
  return path12.join(root, ...LINK_FILE);
}
async function readLink(root) {
  try {
    return JSON.parse(await readFile9(linkPath(root), "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw new Error(`Cannot read ${LINK_FILE.join("/")}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
async function writeLink(root, link) {
  await writePrivateJson(linkPath(root), link);
}
function skillFileContent(skill) {
  const content = normalizeText(skill.content ?? "");
  const match = content.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  let body = content;
  let frontmatter = {};
  if (match) {
    const document = (0, import_yaml5.parseDocument)(match[1], { strict: true, uniqueKeys: true });
    if (document.errors.length === 0 && (0, import_yaml5.isMap)(document.contents)) {
      frontmatter = document.toJS();
      body = content.slice(match[0].length);
    }
  }
  const remoteDescription = typeof skill.description === "string" ? skill.description.trim() : "";
  const existingDescription = typeof frontmatter.description === "string" ? frontmatter.description.trim() : "";
  const description = (remoteDescription || existingDescription).replace(/\r?\n/g, " ");
  if (!description) return null;
  const frontmatterAlreadyMatches = match && frontmatter.name === skill.name && existingDescription === description && (!skill.licence || frontmatter.license === skill.licence);
  if (frontmatterAlreadyMatches) return content.endsWith("\n") ? content : `${content}
`;
  const normalizedFrontmatter = {
    ...frontmatter,
    name: skill.name,
    description,
    ...skill.licence && frontmatter.license === void 0 ? { license: skill.licence } : {}
  };
  delete normalizedFrontmatter.licence;
  const yaml = (0, import_yaml5.stringify)(normalizedFrontmatter, { lineWidth: 0 }).trimEnd();
  return `---
${yaml}
---

${body}${body.endsWith("\n") ? "" : "\n"}`;
}
async function readLocalFile(root, relativePath) {
  try {
    return normalizeText(await readFile9(path12.join(root, ...relativePath.split("/")), "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
var LOCAL_TRANSPORT_KEYS = ["command", "args", "env", "url", "headers"];
var PORTABLE_MCP_PATH = ".agents/mcp.json";
var INSTRUCTION_PRECEDENCE = [
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  "copilot-instructions.md",
  ".cursorrules"
];
var PORTABLE_INSTRUCTIONS_PATH = "AGENTS.md";
var PORTABLE_PERSONA_PATH2 = ".agents/persona.md";
var DEFAULT_PERSONA_PROMPT = "You are a helpful AI assistant.";
function localMcpDefinition(server) {
  const config = server.transport_config ?? {};
  if (server.transport_type === "stdio") {
    if (typeof config.command !== "string") return null;
    return {
      command: config.command,
      ...Array.isArray(config.args) ? { args: config.args } : {},
      ...config.env && typeof config.env === "object" ? { env: config.env } : {}
    };
  }
  if (server.transport_type === "http" || server.transport_type === "sse") {
    if (typeof config.url !== "string") return null;
    return {
      url: config.url,
      ...config.headers && typeof config.headers === "object" ? { headers: config.headers } : {}
    };
  }
  return null;
}
function remoteTransportFor(definition) {
  if (typeof definition?.command === "string") {
    return {
      transport_type: "stdio",
      transport_config: {
        command: definition.command,
        ...definition.args !== void 0 ? { args: definition.args } : {},
        ...definition.env !== void 0 ? { env: definition.env } : {}
      }
    };
  }
  if (typeof definition?.url === "string") {
    return {
      transport_type: definition.url.includes("/sse") ? "sse" : "http",
      transport_config: {
        url: definition.url,
        ...definition.headers !== void 0 ? { headers: definition.headers } : {}
      }
    };
  }
  return null;
}
function mcpDocument(existingContent, additions) {
  let document = { mcpServers: {} };
  if (existingContent !== null) {
    document = JSON.parse(existingContent);
    if (!document.mcpServers || typeof document.mcpServers !== "object" || Array.isArray(document.mcpServers)) {
      document.mcpServers = {};
    }
  }
  for (const [name, definition] of Object.entries(additions)) {
    document.mcpServers[name] = definition;
  }
  return `${JSON.stringify(document, null, 2)}
`;
}
async function requestLatestSnapshot(url, apiKey, playbookId, fetchImpl) {
  try {
    return await request(url, `/api/manage/playbooks/${playbookId}/snapshots/latest`, { apiKey, fetchImpl });
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
}
async function planPull(root, ref, { url, apiKey, fetchImpl, snapshotId, skillsOnly = false } = {}) {
  let playbook;
  let saved;
  try {
    playbook = await resolvePlaybook(url, apiKey, ref, { fetchImpl });
  } catch (error) {
    if (UUID_PATTERN.test(ref) || !String(error?.message).startsWith("No accessible playbook with GUID")) throw error;
    try {
      const suffix = snapshotId ? `?snapshot=${encodeURIComponent(snapshotId)}` : "";
      saved = await request(url, `/api/manage/backups/${encodeURIComponent(ref)}${suffix}`, { apiKey, fetchImpl });
    } catch (backupError) {
      if (backupError?.status === 404) throw error;
      throw backupError;
    }
    playbook = { id: null, guid: ref, name: saved.playbook_name };
  }
  if (!saved) saved = snapshotId ? await request(url, `/api/manage/playbooks/${playbook.id}/snapshots/${encodeURIComponent(snapshotId)}`, { apiKey, fetchImpl }) : await requestLatestSnapshot(url, apiKey, playbook.id, fetchImpl);
  if (saved?.snapshot) {
    if (saved.digest !== snapshotDigest(saved.snapshot)) throw new Error("Central backup digest mismatch; refusing to restore.");
    const restored = await planSnapshotRestore(root, saved.snapshot, { skillsOnly });
    return {
      playbook: { id: playbook.id, guid: playbook.guid, name: playbook.name },
      url,
      actions: restored.actions,
      conflicts: restored.conflicts,
      snapshot: { digest: saved.digest, createdAt: saved.created_at }
    };
  }
  if (snapshotId) throw new Error(`Snapshot '${snapshotId}' was not found.`);
  const actions = [];
  const conflicts = [];
  for (const skill of playbook.skills ?? []) {
    if (typeof skill.name !== "string" || !SAFE_SKILL_NAME2.test(skill.name)) {
      conflicts.push({ kind: "skill", name: String(skill.name), reason: "Remote skill name is not a safe lowercase kebab-case directory name." });
      continue;
    }
    const relativePath = `.agents/skills/${skill.name}/SKILL.md`;
    const content = skillFileContent(skill);
    if (content === null) {
      conflicts.push({ kind: "skill", name: skill.name, reason: "Remote skill has no Agent Skills-compatible description." });
      continue;
    }
    const existing = await readLocalFile(root, relativePath);
    if (existing === null) {
      actions.push({ kind: "skill", name: skill.name, action: "create", path: relativePath, content });
    } else if (existing !== content) {
      conflicts.push({ kind: "skill", name: skill.name, reason: `Local ${relativePath} differs from the remote skill.` });
    }
    for (const file of skill.attachments ?? []) {
      if (!isSafeSkillFile(file.filename)) {
        conflicts.push({
          kind: "skill-file",
          name: `${skill.name}/${String(file.filename)}`,
          reason: "Remote file name is not a safe path inside the skill directory."
        });
        continue;
      }
      const filePath = `.agents/skills/${skill.name}/${file.filename}`;
      const fileContent = normalizeText(file.content ?? "");
      const currentFile = await readLocalFile(root, filePath);
      if (currentFile === null) {
        actions.push({ kind: "skill-file", name: `${skill.name}/${file.filename}`, action: "create", path: filePath, content: fileContent });
      } else if (currentFile !== fileContent) {
        conflicts.push({ kind: "skill-file", name: `${skill.name}/${file.filename}`, reason: `Local ${filePath} differs from the remote file.` });
      }
    }
  }
  if (skillsOnly) return { playbook: { id: playbook.id, guid: playbook.guid, name: playbook.name }, url, actions, conflicts };
  const remoteInstructions = typeof playbook.instructions === "string" ? normalizeText(playbook.instructions) : "";
  if (remoteInstructions.trim().length > 0) {
    const content = remoteInstructions.endsWith("\n") ? remoteInstructions : `${remoteInstructions}
`;
    const existing = await readLocalFile(root, PORTABLE_INSTRUCTIONS_PATH);
    if (existing === null) {
      actions.push({ kind: "instructions", name: PORTABLE_INSTRUCTIONS_PATH, action: "create", path: PORTABLE_INSTRUCTIONS_PATH, content });
    } else if (existing !== content) {
      conflicts.push({ kind: "instructions", name: PORTABLE_INSTRUCTIONS_PATH, reason: `Local ${PORTABLE_INSTRUCTIONS_PATH} differs from the playbook's instructions.` });
    }
  }
  const personaPrompt = typeof playbook.persona?.system_prompt === "string" ? normalizeText(playbook.persona.system_prompt).trim() : "";
  if (personaPrompt.length > 0 && personaPrompt !== DEFAULT_PERSONA_PROMPT) {
    const content = `${personaPrompt}
`;
    const existing = await readLocalFile(root, PORTABLE_PERSONA_PATH2);
    if (existing === null) {
      actions.push({ kind: "persona", name: PORTABLE_PERSONA_PATH2, action: "create", path: PORTABLE_PERSONA_PATH2, content });
    } else if (existing !== content) {
      conflicts.push({ kind: "persona", name: PORTABLE_PERSONA_PATH2, reason: `Local ${PORTABLE_PERSONA_PATH2} differs from the playbook's persona.` });
    }
  }
  const portableContent = await readLocalFile(root, PORTABLE_MCP_PATH);
  let portableServers = {};
  let portableReadable = true;
  if (portableContent !== null) {
    try {
      const parsed = JSON.parse(portableContent);
      portableServers = parsed?.mcpServers && typeof parsed.mcpServers === "object" && !Array.isArray(parsed.mcpServers) ? parsed.mcpServers : {};
    } catch {
      portableReadable = false;
      conflicts.push({ kind: "mcp", name: PORTABLE_MCP_PATH, reason: `Local ${PORTABLE_MCP_PATH} is not valid JSON.` });
    }
  }
  const mcpAdditions = {};
  for (const server of playbook.mcp_servers ?? []) {
    if (typeof server.name !== "string" || server.name.length === 0) continue;
    const definition = localMcpDefinition(server);
    if (definition === null) {
      conflicts.push({
        kind: "mcp",
        name: String(server.name),
        reason: server.transport_type === "openapi" ? "Remote server is an OpenAPI federation server, which has no local client equivalent." : "Remote server has no usable command or URL in its transport configuration."
      });
      continue;
    }
    if (!portableReadable) continue;
    const existing = portableServers[server.name];
    if (existing === void 0) {
      mcpAdditions[server.name] = definition;
    } else if (canonicalJson(existing) !== canonicalJson(definition)) {
      conflicts.push({ kind: "mcp", name: server.name, reason: `Local ${PORTABLE_MCP_PATH} defines '${server.name}' differently.` });
    }
  }
  if (Object.keys(mcpAdditions).length > 0) {
    actions.push({
      kind: "mcp-config",
      name: PORTABLE_MCP_PATH,
      action: portableContent === null ? "create" : "merge",
      path: PORTABLE_MCP_PATH,
      servers: Object.keys(mcpAdditions).sort(),
      content: mcpDocument(portableContent, mcpAdditions)
    });
  }
  return {
    playbook: { id: playbook.id, guid: playbook.guid, name: playbook.name },
    url,
    actions,
    conflicts
  };
}
async function applyPull(root, plan) {
  for (const action of plan.actions) {
    const absolutePath = await assertSafeDestination(root, action.path);
    await mkdir6(path12.dirname(absolutePath), { recursive: true });
    await assertSafeDestination(root, action.path);
    await writeFile6(absolutePath, action.content);
  }
  await writeLink(root, {
    url: plan.url,
    playbookId: plan.playbook.id,
    guid: plan.playbook.guid,
    name: plan.playbook.name,
    lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  return { written: plan.actions.map((action) => action.path) };
}
async function readSkillFiles(skillDocumentPath, skillName, warnings) {
  const directory = path12.dirname(skillDocumentPath);
  const names = [];
  const entries = await readdir6(directory, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (entry.isFile()) {
      names.push(entry.name);
    } else if (entry.isDirectory() && SKILL_FILE_DIRECTORIES.includes(entry.name)) {
      const nested = await readdir6(path12.join(directory, entry.name), { withFileTypes: true }).catch(() => []);
      for (const child of nested) {
        if (child.isFile()) names.push(`${entry.name}/${child.name}`);
      }
    }
  }
  const files = [];
  for (const filename of names.sort()) {
    if (filename === "SKILL.md") continue;
    if (!isSafeSkillFile(filename)) {
      warnings.push({ kind: "skill-file", name: `${skillName}/${filename}`, reason: "File stays in the private snapshot but is outside the hosted skill attachment format." });
      continue;
    }
    const content = await readFile9(path12.join(directory, ...filename.split("/"))).catch(() => null);
    if (content === null) continue;
    if (content.byteLength > MAX_SKILL_FILE_BYTES) {
      warnings.push({ kind: "skill-file", name: `${skillName}/${filename}`, reason: `File is ${content.byteLength} bytes; the hosted attachment limit is ${MAX_SKILL_FILE_BYTES}, but it stays in the private snapshot.` });
      continue;
    }
    let normalized;
    try {
      if (content.some((byte) => byte < 32 && byte !== 9 && byte !== 10 && byte !== 13)) throw new Error("binary");
      normalized = normalizeText(new TextDecoder("utf-8", { fatal: true }).decode(content));
    } catch {
      warnings.push({ kind: "skill-file", name: `${skillName}/${filename}`, reason: "Binary file stays in the private snapshot but cannot be a hosted text attachment." });
      continue;
    }
    files.push({ filename, content: normalized });
  }
  return files;
}
async function localSkillsForPush(report, conflicts, warnings) {
  const groups = /* @__PURE__ */ new Map();
  for (const skill of report.inventory.skills) {
    const group = groups.get(skill.name) ?? [];
    group.push(skill);
    groups.set(skill.name, group);
  }
  const skills = [];
  for (const [name, variants] of groups) {
    if (!SAFE_SKILL_NAME2.test(name)) {
      conflicts.push({ kind: "skill", name, reason: "Skill name is not a safe lowercase kebab-case name; skipped." });
      continue;
    }
    if (new Set(variants.map((item) => item.treeDigest ?? item.digest)).size > 1) {
      conflicts.push({ kind: "skill", name, reason: "Skill trees differ across platforms; resolve the drift before pushing." });
      continue;
    }
    const chosen = variants.find((item) => item.platform === "portable") ?? variants[0];
    const files = chosen.absolutePath ? await readSkillFiles(chosen.absolutePath, name, warnings) : [];
    skills.push({ name, description: chosen.description ?? "", content: chosen.content, source: chosen.source, files });
  }
  return skills;
}
function localInstructionsForPush(report, conflicts) {
  const candidates = report.inventory.instructions.filter((item) => !item.source.includes("/") && INSTRUCTION_PRECEDENCE.includes(item.source));
  if (candidates.length === 0) return null;
  const canonical = candidates.find((item) => item.source === "AGENTS.md");
  const substantive = candidates.filter((item) => !(canonical && item.source === "CLAUDE.md" && item.content.trim() === "@AGENTS.md"));
  if (!canonical && candidates.some((item) => item.source === "CLAUDE.md" && item.content.trim() === "@AGENTS.md")) {
    conflicts.push({ kind: "instructions", name: "CLAUDE.md", reason: "CLAUDE.md imports AGENTS.md, but AGENTS.md is missing." });
    return null;
  }
  if (new Set(substantive.map((item) => item.digest)).size > 1) {
    conflicts.push({
      kind: "instructions",
      name: substantive.map((item) => item.source).sort().join(", "),
      reason: "Project-root instruction files differ from each other; align them before pushing."
    });
    return null;
  }
  const ordered = [...substantive].sort(
    (a, b) => INSTRUCTION_PRECEDENCE.indexOf(a.source) - INSTRUCTION_PRECEDENCE.indexOf(b.source)
  );
  return { source: ordered[0].source, content: ordered[0].content };
}
function localMcpServersForPush(report, conflicts) {
  const groups = /* @__PURE__ */ new Map();
  for (const server of report.inventory.mcpServers) {
    const group = groups.get(server.name) ?? [];
    group.push(server);
    groups.set(server.name, group);
  }
  const servers = [];
  for (const [name, variants] of groups) {
    if (new Set(variants.map((item) => canonicalJson(item.definition))).size > 1) {
      conflicts.push({ kind: "mcp", name, reason: "MCP server definitions differ across platforms; resolve the drift before pushing." });
      continue;
    }
    const transport = remoteTransportFor(variants[0].definition);
    if (transport === null) {
      conflicts.push({ kind: "mcp", name, reason: "MCP server has neither a command nor a URL; skipped." });
      continue;
    }
    servers.push({ name, ...transport, sources: variants.map((item) => item.source) });
  }
  return servers;
}
function mergedTransportConfig(remoteConfig, localConfig) {
  const preserved = Object.fromEntries(
    Object.entries(remoteConfig ?? {}).filter(([key]) => !LOCAL_TRANSPORT_KEYS.includes(key))
  );
  return { ...preserved, ...localConfig };
}
function remoteMatchesLocal(remoteServer, localServer) {
  if (remoteServer.transport_type !== localServer.transport_type) return false;
  const projection = Object.fromEntries(
    Object.entries(remoteServer.transport_config ?? {}).filter(([key]) => LOCAL_TRANSPORT_KEYS.includes(key))
  );
  return canonicalJson(projection) === canonicalJson(localServer.transport_config);
}
async function planPush(root, options = {}) {
  return planPushFrom(await runDoctor(root), root, options);
}
async function planGlobalPush(options = {}) {
  const homedir = options.homedir ?? os5.homedir();
  const report = await runGlobalDoctor(options);
  return planPushFrom(report, homedir, {
    ...options,
    scope: "global",
    displayName: `${os5.hostname()} workstation`
  });
}
function skillFileActions(skill, remoteSkill) {
  const actions = [];
  const remoteFiles = new Map((remoteSkill?.attachments ?? []).map((file) => [file.filename, file]));
  for (const file of skill.files ?? []) {
    const existing = remoteFiles.get(file.filename);
    const base = {
      kind: "skill-file",
      name: `${skill.name}/${file.filename}`,
      skill: skill.name,
      filename: file.filename,
      // Null for a skill that does not exist remotely yet; applyPush fills it
      // in from the create response.
      skillId: remoteSkill?.id ?? null
    };
    if (!existing) {
      actions.push({ ...base, action: "create" });
    } else if (normalizeText(existing.content ?? "") !== file.content) {
      actions.push({ ...base, action: "update", attachmentId: existing.id });
    }
  }
  return actions;
}
async function planPushFrom(report, root, { url, apiKey, fetchImpl, scope = "project", displayName } = {}) {
  const conflicts = [];
  const warnings = [];
  const skills = await localSkillsForPush(report, conflicts, warnings);
  const mcpServers = scope === "global" ? [] : localMcpServersForPush(report, conflicts);
  const instructions = localInstructionsForPush(report, conflicts);
  const uploadedSources = /* @__PURE__ */ new Set([
    ...skills.map((skill) => skill.source),
    ...mcpServers.flatMap((server) => server.sources),
    ...instructions ? [instructions.source] : []
  ]);
  const leaking = report.findings.filter((item) => item.code === "secret.hardcoded" && uploadedSources.has(item.source));
  if (leaking.length > 0) {
    const sources = [...new Set(leaking.map((item) => item.source))].join(", ");
    throw new Error(`Refusing to push: possible hard-coded credentials in ${sources}. Move secrets to environment references first.`);
  }
  const manifest = comparableManifest(createManifest(report, { displayName }));
  const portable = await buildPortableSnapshot(report, root, manifest, instructions, { skipMcp: scope === "global" });
  conflicts.push(...portable.conflicts);
  const link = await readLink(root);
  let remote = null;
  if (link?.playbookId && link.url === url) {
    remote = await getPlaybook(url, apiKey, link.playbookId, { fetchImpl });
  }
  const actions = [];
  if (portable.snapshot && conflicts.length === 0) {
    const latest = remote ? await requestLatestSnapshot(url, apiKey, remote.id, fetchImpl) : null;
    if (latest?.digest !== portable.digest) {
      actions.push({
        kind: "snapshot",
        action: "create",
        name: `${portable.snapshot.files.length} portable file(s)`,
        digest: portable.digest,
        paths: portable.snapshot.files.map((file) => file.path)
      });
    }
  }
  if (!remote) {
    actions.push({ kind: "playbook", action: "create", name: manifest.metadata.displayName || manifest.metadata.name });
    if (instructions) {
      actions.push({ kind: "instructions", action: "create", name: instructions.source });
    }
    for (const skill of skills) {
      actions.push({ kind: "skill", action: "create", name: skill.name });
      actions.push(...skillFileActions(skill, null));
    }
    for (const server of mcpServers) {
      actions.push({ kind: "mcp", action: "create", name: server.name });
    }
  } else {
    if (canonicalJson(remote.config?.agentplaybook ?? null) !== canonicalJson(manifest)) {
      actions.push({ kind: "playbook", action: "update-config", name: remote.name });
    }
    if (instructions && normalizeText(remote.instructions ?? "") !== instructions.content) {
      actions.push({ kind: "instructions", action: remote.instructions ? "update" : "create", name: instructions.source });
    }
    const remoteSkills = new Map((remote.skills ?? []).map((skill) => [skill.name, skill]));
    for (const skill of skills) {
      const existing = remoteSkills.get(skill.name);
      if (!existing) {
        actions.push({ kind: "skill", action: "create", name: skill.name });
      } else if (normalizeText(existing.content ?? "") !== skill.content || (existing.description ?? "") !== skill.description) {
        actions.push({ kind: "skill", action: "update", name: skill.name, skillId: existing.id });
      }
      actions.push(...skillFileActions(skill, existing));
    }
    const remoteMcp = new Map((remote.mcp_servers ?? []).map((server) => [server.name, server]));
    for (const server of mcpServers) {
      const existing = remoteMcp.get(server.name);
      if (!existing) {
        actions.push({ kind: "mcp", action: "create", name: server.name });
      } else if (!remoteMatchesLocal(existing, server)) {
        actions.push({
          kind: "mcp",
          action: "update",
          name: server.name,
          mcpServerId: existing.id,
          transport_config: mergedTransportConfig(existing.transport_config, server.transport_config)
        });
      }
    }
  }
  return {
    url,
    manifest,
    skills,
    mcpServers,
    instructions,
    snapshot: portable.snapshot,
    remote: remote ? { id: remote.id, guid: remote.guid, name: remote.name } : null,
    // Other keys in the remote config (config.hermes of a bundle, for one) are
    // not this manifest's to drop; the update below writes them back unchanged.
    remoteConfig: remote?.config && typeof remote.config === "object" && !Array.isArray(remote.config) ? remote.config : {},
    actions,
    conflicts,
    warnings,
    scope,
    root
  };
}
async function applyPush(root, plan, { apiKey, fetchImpl } = {}) {
  if (plan.conflicts.length > 0 || !plan.snapshot) {
    throw new Error("Refusing an incomplete push: resolve all plan conflicts before creating a central backup.");
  }
  const { url } = plan;
  let playbookId = plan.remote?.id ?? null;
  let guid = plan.remote?.guid ?? null;
  let name = plan.remote?.name ?? null;
  const instructionsAction = plan.actions.find((action) => action.kind === "instructions");
  const createAction = plan.actions.find((action) => action.kind === "playbook" && action.action === "create");
  if (createAction) {
    const created = await request(url, "/api/manage/playbooks", {
      method: "POST",
      apiKey,
      fetchImpl,
      body: {
        name: createAction.name,
        config: { agentplaybook: plan.manifest },
        ...instructionsAction ? { instructions: plan.instructions.content } : {}
      }
    });
    playbookId = created.id;
    guid = created.guid;
    name = created.name;
    await writeLink(root, { url, playbookId, guid, name, pendingSync: true });
  } else {
    const update = {};
    if (plan.actions.some((action) => action.kind === "playbook" && action.action === "update-config")) {
      update.config = { ...plan.remoteConfig ?? {}, agentplaybook: plan.manifest };
    }
    if (instructionsAction) update.instructions = plan.instructions.content;
    if (Object.keys(update).length > 0) {
      await request(url, `/api/manage/playbooks/${playbookId}`, {
        method: "PUT",
        apiKey,
        fetchImpl,
        body: update
      });
    }
  }
  const skillByName = new Map(plan.skills.map((skill) => [skill.name, skill]));
  const skillIdByName = /* @__PURE__ */ new Map();
  for (const action of plan.actions) {
    if (action.kind === "skill" && action.skillId) skillIdByName.set(action.name, action.skillId);
    if (action.kind === "skill-file" && action.skillId) skillIdByName.set(action.skill, action.skillId);
  }
  for (const action of plan.actions) {
    if (action.kind !== "skill") continue;
    const skill = skillByName.get(action.name);
    if (action.action === "create") {
      const created = await request(url, `/api/manage/playbooks/${playbookId}/skills`, {
        method: "POST",
        apiKey,
        fetchImpl,
        body: { name: skill.name, description: skill.description, content: skill.content }
      });
      if (created?.id) skillIdByName.set(skill.name, created.id);
    } else {
      await request(url, `/api/manage/playbooks/${playbookId}/skills/${action.skillId}`, {
        method: "PUT",
        apiKey,
        fetchImpl,
        body: { name: skill.name, description: skill.description, content: skill.content }
      });
    }
  }
  for (const action of plan.actions) {
    if (action.kind !== "skill-file") continue;
    const skillId = skillIdByName.get(action.skill);
    const file = (skillByName.get(action.skill)?.files ?? []).find((item) => item.filename === action.filename);
    if (!skillId || !file) continue;
    const body = { filename: file.filename, content: file.content };
    if (action.action === "create") {
      await request(url, `/api/manage/skills/${skillId}/attachments`, { method: "POST", apiKey, fetchImpl, body });
    } else {
      await request(url, `/api/manage/skills/${skillId}/attachments/${action.attachmentId}`, { method: "PUT", apiKey, fetchImpl, body });
    }
  }
  const serverByName = new Map((plan.mcpServers ?? []).map((server) => [server.name, server]));
  for (const action of plan.actions) {
    if (action.kind !== "mcp") continue;
    const server = serverByName.get(action.name);
    if (action.action === "create") {
      await request(url, `/api/manage/playbooks/${playbookId}/mcp-servers`, {
        method: "POST",
        apiKey,
        fetchImpl,
        body: {
          name: server.name,
          transport_type: server.transport_type,
          transport_config: server.transport_config
        }
      });
    } else {
      await request(url, `/api/manage/playbooks/${playbookId}/mcp-servers/${action.mcpServerId}`, {
        method: "PUT",
        apiKey,
        fetchImpl,
        body: {
          transport_type: server.transport_type,
          transport_config: action.transport_config
        }
      });
    }
  }
  if (plan.actions.some((action) => action.kind === "snapshot")) {
    await request(url, `/api/manage/playbooks/${playbookId}/snapshots`, {
      method: "POST",
      apiKey,
      fetchImpl,
      body: { snapshot: plan.snapshot }
    });
  }
  await writeLink(root, { url, playbookId, guid, name, lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString() });
  return { playbookId, guid, name };
}
function decidePush({ apply, yes, json: json2, interactive, actionCount }) {
  if (apply || yes) return { upload: true, reason: "explicit" };
  if (actionCount === 0) return { upload: false, reason: "nothing-to-do" };
  if (json2) return { upload: false, reason: "needs-explicit-flag" };
  if (!interactive) return { upload: false, reason: "needs-explicit-flag" };
  return { upload: false, reason: "ask" };
}

// src/hermes-distribution.js
var PORTABLE_SKILLS_DIR = ".agents/skills";
var PORTABLE_PERSONA_PATH3 = ".agents/persona.md";
var MANIFEST_FILENAME = "distribution.yaml";
var HERMES_REQUIRES = ">=0.20.0";
var SKILL_FILE_DIRECTORIES2 = ["scripts", "references", "assets", "examples", "templates"];
var SAFE_PROFILE_NAME = /^[a-z0-9](?:[a-z0-9_-]{0,62}[a-z0-9])?$/;
async function readIfExists3(absolutePath) {
  try {
    return normalizeText(await readFile10(absolutePath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
function yamlScalar(value) {
  const text = String(value);
  return /^[A-Za-z0-9][A-Za-z0-9 ._\-/:]*$/.test(text) && !/:\s/.test(text) ? text : JSON.stringify(text);
}
function renderManifest({ name, version, description, author, owned }) {
  const lines = [
    "# Generated by `agentplaybooks export hermes`. Edit the playbook, not this file.",
    `name: ${yamlScalar(name)}`,
    `version: ${yamlScalar(version)}`
  ];
  if (description) lines.push(`description: ${yamlScalar(description)}`);
  if (author) lines.push(`author: ${yamlScalar(author)}`);
  lines.push(`hermes_requires: ${yamlScalar(HERMES_REQUIRES)}`);
  lines.push("");
  lines.push("# Replaced on every `hermes profile update`. Everything else in the profile");
  lines.push("# -- sessions, memories, state.db, .env, logs -- belongs to the user and is");
  lines.push("# never touched, so a bot can be updated without losing what it remembers.");
  lines.push("#");
  lines.push("# config.yaml is deliberately not listed: `profile install` replaces that file");
  lines.push("# rather than merging it, so shipping one would pin the bot's model and");
  lines.push("# providers to whatever was true when this was exported.");
  lines.push("distribution_owned:");
  for (const entry of owned) lines.push(`  - ${entry}`);
  return `${lines.join("\n")}
`;
}
async function readPortableSkills(root) {
  const skillsRoot = path13.join(root, ...PORTABLE_SKILLS_DIR.split("/"));
  const entries = await readdir7(skillsRoot, { withFileTypes: true }).catch(() => []);
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const directory = path13.join(skillsRoot, entry.name);
    const document = await readIfExists3(path13.join(directory, "SKILL.md"));
    if (document === null) continue;
    const files = [{ relativePath: "SKILL.md", content: document }];
    const inside = await readdir7(directory, { withFileTypes: true }).catch(() => []);
    for (const child of inside) {
      if (child.isFile() && child.name !== "SKILL.md") {
        const content = await readIfExists3(path13.join(directory, child.name));
        if (content !== null) files.push({ relativePath: child.name, content });
      } else if (child.isDirectory() && SKILL_FILE_DIRECTORIES2.includes(child.name)) {
        const nested = await readdir7(path13.join(directory, child.name), { withFileTypes: true }).catch(() => []);
        for (const file of nested) {
          if (!file.isFile()) continue;
          const content = await readIfExists3(path13.join(directory, child.name, file.name));
          if (content !== null) files.push({ relativePath: `${child.name}/${file.name}`, content });
        }
      }
    }
    files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    skills.push({ name: entry.name, files });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}
async function planHermesExport(root, destination, { name, version } = {}) {
  const link = await readLink(root);
  const profileName = (name ?? link?.name ?? path13.basename(root)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!SAFE_PROFILE_NAME.test(profileName)) {
    throw new Error(`'${profileName}' is not a usable Hermes profile name. Pass --name with a lowercase, hyphenated one.`);
  }
  const skills = await readPortableSkills(root);
  const persona = await readIfExists3(path13.join(root, ...PORTABLE_PERSONA_PATH3.split("/")));
  if (skills.length === 0 && persona === null) {
    throw new Error(`Nothing to export: ${root} has no ${PORTABLE_SKILLS_DIR} and no ${PORTABLE_PERSONA_PATH3}. Run 'agentplaybooks pull <playbook> --apply' first.`);
  }
  const files = [];
  if (persona !== null && persona.trim().length > 0) {
    files.push({ path: "SOUL.md", content: persona.endsWith("\n") ? persona : `${persona}
` });
  }
  for (const skill of skills) {
    for (const file of skill.files) {
      files.push({
        path: `skills/${skill.name}/${file.relativePath}`,
        content: file.content.endsWith("\n") ? file.content : `${file.content}
`
      });
    }
  }
  const owned = [MANIFEST_FILENAME];
  if (files.some((file) => file.path === "SOUL.md")) owned.push("SOUL.md");
  if (skills.length > 0) owned.push("skills/");
  files.unshift({
    path: MANIFEST_FILENAME,
    content: renderManifest({
      name: profileName,
      version: version ?? "0.1.0",
      description: link?.name ? `Hermes profile generated from the '${link.name}' playbook` : null,
      author: null,
      owned
    })
  });
  return {
    root,
    destination: path13.resolve(destination),
    profileName,
    playbook: link ? { guid: link.guid, name: link.name } : null,
    skills: skills.map((skill) => skill.name),
    files
  };
}
async function applyHermesExport(plan) {
  const written = [];
  for (const file of plan.files) {
    const absolutePath = path13.join(plan.destination, ...file.path.split("/"));
    await mkdir7(path13.dirname(absolutePath), { recursive: true });
    const temporary = path13.join(
      path13.dirname(absolutePath),
      `.${path13.basename(absolutePath)}.${process.pid}.tmp`
    );
    await writeFile7(temporary, file.content, "utf8");
    await rename7(temporary, absolutePath);
    written.push(file.path);
  }
  return { written };
}
function printHermesExportPlan(plan) {
  console.log(`Hermes profile '${plan.profileName}' from ${plan.playbook?.name ?? "this project"}:`);
  for (const file of plan.files) console.log(`  write ${file.path}`);
  if (plan.skills.length > 0) console.log(`  ${plan.skills.length} skill(s): ${plan.skills.join(", ")}`);
}
function hermesInstallHint(plan) {
  return [
    `  hermes profile install ${plan.destination} --name ${plan.profileName}`,
    `  agentplaybooks sync --target=hermes --profile=${plan.profileName} --apply   # MCP servers, model`,
    "",
    `Later, to take an update: re-run 'pull' and 'export hermes', then`,
    `  hermes profile update ${plan.profileName}`
  ].join("\n");
}

// src/connect.js
import { readFile as readFile11 } from "node:fs/promises";
import path14 from "node:path";
import { fileURLToPath } from "node:url";
import { createHash as createHash6 } from "node:crypto";
var GUID_PATTERN = /^[0-9a-f]{8,}$/i;
var UUID_PATTERN2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var SAFE_ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
var DEFAULT_KEY_HEADER = "X-API-Key";
function playbookEndpoint(playbook, baseUrl) {
  return `${baseUrl}/api/mcp/${playbook}`;
}
function accountEndpoint(baseUrl) {
  return `${baseUrl}/api/mcp/manage`;
}
function defaultKeyEnvVar(entryName) {
  return `APBKS_KEY_${entryName.replace(/[^A-Za-z0-9]+/g, "_").toUpperCase()}`;
}
function serverDefinition({ url, keyEnvVar, keyHeader = DEFAULT_KEY_HEADER, target = "claude" }) {
  if (target === "hermes") {
    return {
      command: process.execPath,
      args: [fileURLToPath(new URL("../bin/agentplaybooks.js", import.meta.url)), "mcp", "stdio", "--url", url, "--key-env", keyEnvVar, "--key-header", keyHeader],
      env: { [keyEnvVar]: `\${${keyEnvVar}}` }
    };
  }
  return { type: "http", url, headers: { [keyHeader]: `\${${keyEnvVar}}` } };
}
async function readIfPresent(absolutePath) {
  try {
    return await readFile11(absolutePath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw new Error(`Cannot read ${absolutePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
async function planConnect(root, options = {}) {
  const playbooks = [...new Set([
    ...Array.isArray(options.playbooks) ? options.playbooks : [],
    ...options.playbook ? [options.playbook] : []
  ].flatMap((value) => String(value).split(",")).map((value) => value.trim()).filter(Boolean))];
  const account = Boolean(options.account);
  if (account && playbooks.length > 0) {
    throw new Error("Choose either the whole account (--account) or one or more playbook GUIDs, not both.");
  }
  if (!account && playbooks.length === 0) {
    throw new Error("Which playbook? Pass one or more GUIDs, or use --account for the whole account.");
  }
  for (const playbook of playbooks) {
    if (!GUID_PATTERN.test(playbook) && !UUID_PATTERN2.test(playbook)) {
      throw new Error(`"${playbook}" is not a playbook GUID. Copy it from the playbook's MCP endpoint URL.`);
    }
  }
  if (options.name?.trim() && playbooks.length > 1) {
    throw new Error("--name can only be used with --account or a single playbook.");
  }
  const targets = options.targets?.length ? options.targets : ["claude"];
  if ((options.profile || options.hermesHome) && !targets.includes("hermes")) {
    throw new Error("--profile and --hermes-home require --target=hermes.");
  }
  const baseUrl = resolveBaseUrl(options.url, options.env ?? process.env);
  const entries = account ? [{ name: options.name?.trim() || "agentplaybooks-account", url: accountEndpoint(baseUrl), playbook: null }] : playbooks.map((playbook) => ({
    name: options.name?.trim() || (playbooks.length === 1 ? "agentplaybooks" : `agentplaybooks-${playbook.slice(0, 8)}`),
    url: playbookEndpoint(playbook, baseUrl),
    playbook
  }));
  const keyEnvVar = options.keyEnvVar?.trim() || (account || playbooks.length > 1 ? "AGENTPLAYBOOKS_API_KEY" : defaultKeyEnvVar(entries[0].name));
  if (!SAFE_ENV_NAME.test(keyEnvVar)) {
    throw new Error(`"${keyEnvVar}" is not a usable environment variable name.`);
  }
  const keyHeader = options.keyHeader?.trim() || DEFAULT_KEY_HEADER;
  const conflicts = [];
  const fileActions = [];
  for (const target of targets) {
    const definitions = Object.fromEntries(entries.map((entry) => [
      entry.name,
      serverDefinition({ url: entry.url, keyEnvVar, keyHeader, target })
    ]));
    if (target === "hermes") {
      const action2 = await planHermesMcpServersAction({
        definitions,
        conflicts,
        env: options.env,
        homedir: options.homedir,
        platform: options.platform,
        hermesHome: options.hermesHome,
        hermesProfileName: options.profile,
        externalDir: options.externalDir ?? null
      });
      if (action2) fileActions.push(action2);
      continue;
    }
    const probe = planMcpServersAction({ root, target, definitions, conflicts: [] });
    if (!probe) {
      planMcpServersAction({ root, target, definitions, conflicts });
      continue;
    }
    const existingContent = await readIfPresent(probe.absolutePath);
    const action = planMcpServersAction({ root, target, definitions, existingContent, conflicts });
    if (action) fileActions.push(action);
  }
  return {
    root,
    scope: account ? "account" : "playbooks",
    account,
    playbooks,
    entries,
    // Retain the old fields for callers that consume a single-playbook plan.
    playbook: playbooks[0] ?? null,
    url: entries.length === 1 ? entries[0].url : null,
    entryName: entries.length === 1 ? entries[0].name : null,
    keyEnvVar,
    keyHeader,
    targets,
    fileActions,
    conflicts,
    // A variable the planning process cannot see is one the agent tool probably
    // cannot see either — worth saying out loud rather than discovering later
    // through an empty tool list.
    keyPresentInEnvironment: Boolean((options.env ?? process.env)[keyEnvVar]),
    changed: fileActions.length > 0
  };
}
async function applyConnect(plan) {
  if (plan.conflicts.length) throw new Error("Resolve connection conflicts before applying; no files were written.");
  if (!plan.changed) return { applied: false, written: [], backups: [] };
  for (const action of plan.fileActions) {
    if (!("expectedHash" in action)) continue;
    const current = await readIfPresent(action.absolutePath);
    const hash = current === null ? null : createHash6("sha256").update(current).digest("hex");
    if (hash !== action.expectedHash) throw new Error(`Connection target changed after preview: ${action.path}.`);
  }
  const backupDirectory = path14.join(plan.root, ".agentplaybooks", "backups", `connect-${Date.now()}`);
  const { written, backups } = await applyAdapters(plan.fileActions, backupDirectory);
  return { applied: true, written, backups };
}
function printConnectPlan(plan, log = console.log) {
  log(plan.account ? "Account connection:" : `Playbook connection${plan.entries.length === 1 ? "" : "s"}:`);
  for (const entry of plan.entries) log(`  ${entry.name}: ${entry.url}`);
  log(`Credential:        ${plan.keyHeader}: \${${plan.keyEnvVar}} (read from the environment, never written)`);
  if (plan.fileActions.length === 0) {
    log("\nNothing to write.");
  } else {
    log("");
    for (const action of plan.fileActions) {
      log(`${action.action === "create" ? "create" : "merge "} ${action.path}  (${action.target})`);
    }
  }
  if (!plan.keyPresentInEnvironment) {
    log(`
${plan.keyEnvVar} is not set in this shell. Set it before starting the agent tool \u2014`);
    log("a variable set afterwards is invisible to a process already running, which");
    log("looks the same from the inside as a rejected key: no tools, refresh fails.");
  }
  log("\nIf a client does not expand ${VAR} in headers, it sends the placeholder");
  log("verbatim. The endpoint reports that specifically, so a 403 will say the");
  log("reference was not expanded rather than blaming a permission.");
  for (const item of plan.conflicts) {
    log(`
conflict (${item.target}): ${item.reason}`);
  }
}

// src/hermes-setup.js
import { access as access3, readFile as readFile12, stat as stat2, lstat as lstat3 } from "node:fs/promises";
import { constants } from "node:fs";
import { createHash as createHash7 } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os6 from "node:os";
import path15 from "node:path";
var execute = promisify(execFile);
var digest2 = (value) => value === null ? null : createHash7("sha256").update(value).digest("hex");
async function readOptional(file) {
  try {
    return await readFile12(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function writableDestination(destination) {
  let candidate = destination;
  for (; ; ) {
    try {
      const info = await stat2(candidate);
      await access3(candidate, constants.W_OK | (info.isDirectory() ? constants.X_OK : 0));
      if (!info.isDirectory()) await access3(path15.dirname(candidate), constants.W_OK | constants.X_OK);
      return true;
    } catch (error) {
      if (error.code !== "ENOENT") return false;
      const parent = path15.dirname(candidate);
      if (parent === candidate) return false;
      candidate = parent;
    }
  }
}
function serviceUrl(options) {
  const base = resolveBaseUrl(options.url, options.env ?? process.env);
  const url = new URL(base);
  if (url.username || url.password || url.search || url.hash || !["https:", "http:"].includes(url.protocol) || url.protocol === "http:" && !options.allowInsecureHttp && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("Use HTTPS, localhost HTTP, or explicitly --allow-insecure-http for an intranet instance.");
  }
  return base;
}
async function inspectHermes(root, options = {}) {
  const env = options.env ?? process.env;
  const profile = await hermesProfile(options);
  let hermesInstalled = false;
  try {
    await (options.execute ?? execute)(options.hermesBin ?? "hermes", ["--version"], {
      env: { ...env, HERMES_HOME: profile.directory },
      timeout: 5e3,
      maxBuffer: 8192
    });
    hermesInstalled = true;
  } catch {
  }
  const keyEnvVar = options.keyEnvVar ?? "APBKS_KEY_AGENTPLAYBOOKS";
  if (!/^[A-Z_][A-Z0-9_]*$/.test(keyEnvVar)) throw new Error("Invalid key environment variable name.");
  const profileEnv = (await readOptional(path15.join(profile.directory, ".env")))?.toString() ?? "";
  const declared = profileEnv.split(/\r?\n/).some((line) => /^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/.exec(line)?.[1] === keyEnvVar);
  return {
    host: os6.hostname(),
    profile: profile.directory,
    nodeSupported: Number(process.versions.node.split(".")[0]) >= 20,
    hermesInstalled,
    profileWritable: await (options.writable ?? writableDestination)(path15.join(profile.directory, "config.yaml")),
    projectWritable: await (options.writable ?? writableDestination)(root),
    keyEnvVar,
    keyInProcess: Boolean(env[keyEnvVar]),
    keyDeclaredInProfile: declared,
    runtimeHint: "Run on the gateway host/container that owns this profile. Restart the gateway after changing its secret environment."
  };
}
async function planHermesSetup(root, options = {}) {
  root = path15.resolve(root);
  const url = serviceUrl(options);
  const diagnostics = await inspectHermes(root, options);
  const connect = await planConnect(root, { ...options, url, targets: ["hermes"], externalDir: path15.join(root, ".agents", "skills") });
  const conflicts = [...connect.conflicts];
  const fileActions = [...connect.fileActions];
  for (const [ok, name, reason] of [
    [diagnostics.nodeSupported, "node", "Node.js 20 or later is required."],
    [diagnostics.hermesInstalled, "hermes", "Hermes is unavailable on this host; run setup in the gateway host/container."],
    [diagnostics.profileWritable, "profile", `Hermes profile is not writable: ${diagnostics.profile}. Fix its service-user ownership on the gateway.`],
    [diagnostics.projectWritable, "project", `Project is not writable: ${root}.`]
  ]) if (!ok) conflicts.push({ name, reason });
  if (!options.toolsOnly) {
    const apiKey = options.apiKey ?? await resolveApiKey(url, options);
    if (!apiKey) {
      conflicts.push({ name: "login", reason: "Run apb login for skill download, or use --tools-only to connect hosted tools without restoring local files." });
    } else {
      const pull = await planPull(root, options.playbook, { url, apiKey, fetchImpl: options.fetchImpl, skillsOnly: true });
      conflicts.push(...pull.conflicts);
      for (const action of pull.actions) fileActions.push({ ...action, expectedHash: null, restore: true, absolutePath: await assertSafeDestination(root, action.path) });
      fileActions.push({
        name: "remote link",
        path: ".agentplaybooks/remote.json",
        absolutePath: path15.join(root, ".agentplaybooks/remote.json"),
        content: JSON.stringify({ url, playbookId: pull.playbook.id, guid: pull.playbook.guid, name: pull.playbook.name }, null, 2) + "\n"
      });
    }
  }
  const changed = [];
  for (const action of fileActions) {
    const old = await readOptional(action.absolutePath);
    const content = Buffer.isBuffer(action.content) ? action.content : Buffer.from(action.content);
    if ("expectedHash" in action && action.expectedHash !== digest2(old)) {
      conflicts.push({ name: action.path, reason: "Destination changed while preparing setup; retry the preview." });
      continue;
    }
    if (old?.equals(content)) continue;
    changed.push({ ...action, action: old === null ? "create" : "merge", expectedHash: digest2(old) });
    if (!await (options.writable ?? writableDestination)(action.absolutePath)) conflicts.push({ name: action.path, reason: "Destination is not writable." });
  }
  return {
    root,
    url,
    diagnostics,
    fileActions: changed,
    conflicts,
    entries: connect.entries,
    keyEnvVar: connect.keyEnvVar,
    changed: changed.length > 0,
    toolsOnly: Boolean(options.toolsOnly)
  };
}
function publicHermesSetup(plan) {
  return { ...plan, fileActions: plan.fileActions.map(({ content: _content, ...action }) => action) };
}
async function applyHermesSetup(plan) {
  if (plan.conflicts.length) throw new Error("Resolve setup conflicts before applying; no files were written.");
  for (const action of plan.fileActions) {
    if (action.restore) await assertSafeDestination(plan.root, action.path);
    if (action.path === ".agentplaybooks/remote.json") {
      for (const target of [path15.join(plan.root, ".agentplaybooks"), action.absolutePath]) {
        const info = await lstat3(target).catch((error) => {
          if (error.code !== "ENOENT") throw error;
        });
        if (info?.isSymbolicLink()) throw new Error("Remote link destination is a symlink.");
      }
    }
    if (digest2(await readOptional(action.absolutePath)) !== action.expectedHash) throw new Error(`Setup target changed after preview: ${action.path}.`);
    if (!await writableDestination(action.absolutePath)) throw new Error(`Setup destination is no longer writable: ${action.path}.`);
  }
  return applyAdapters(plan.fileActions, path15.join(plan.diagnostics.profile, ".agentplaybooks", "backups", `setup-${Date.now()}`));
}
async function checkHermesTools(endpoint, options = {}) {
  serviceUrl({ ...options, url: endpoint.replace(/\/api\/mcp\/[^/]+$/, "") });
  const keyEnvVar = options.keyEnvVar ?? "APBKS_KEY_AGENTPLAYBOOKS";
  const key = (options.env ?? process.env)[keyEnvVar];
  if (!key) return { ok: false, status: "missing-key-in-process", keyEnvVar };
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "X-API-Key": key };
  let id = 0;
  const call = async (method, params, notification = false) => {
    const response = await (options.fetchImpl ?? fetch)(endpoint, {
      method: "POST",
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(5e3),
      body: JSON.stringify({ jsonrpc: "2.0", ...!notification ? { id: ++id } : {}, method, ...params ? { params } : {} })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const session = response.headers.get("mcp-session-id");
    if (session) headers["Mcp-Session-Id"] = session;
    if (notification) {
      await response.body?.cancel();
      return null;
    }
    const text = await response.text();
    let message;
    if (response.headers.get("content-type")?.includes("text/event-stream")) {
      message = text.split(/\r?\n\r?\n/).map((event) => event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n")).filter(Boolean).map((value) => JSON.parse(value)).find((value) => value.id === id);
    } else message = JSON.parse(text);
    if (!message || message.error || !message.result) throw new Error("MCP rejected request");
    return message.result;
  };
  try {
    const init = await call("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "agentplaybooks-check", version: "1" } });
    headers["MCP-Protocol-Version"] = init.protocolVersion ?? "2025-03-26";
    await call("notifications/initialized", void 0, true);
    const result = await call("tools/list");
    if (!Array.isArray(result.tools)) throw new Error("Invalid tools list");
    return { ok: true, status: "connected", toolCount: result.tools.length, moreTools: Boolean(result.nextCursor) };
  } catch (error) {
    return { ok: false, status: /^HTTP \d{3}$/.test(error.message) ? error.message : "connection-or-protocol-error" };
  }
}
function printHermesSetup(plan, log = console.log) {
  const d = plan.diagnostics;
  log(`Hermes setup on ${d.host}: ${d.profile}`);
  log(d.runtimeHint);
  log(`Credential: ${plan.keyEnvVar}; available in this process: ${d.keyInProcess ? "yes" : "no"}; declared in profile .env: ${d.keyDeclaredInProfile ? "yes" : "no"}.`);
  log(plan.toolsOnly ? "Connect hosted tools; register the local skill directory." : "Restore complete skill trees and connect hosted tools; register the restored skill directory.");
  for (const action of plan.fileActions) log(`  ${action.action} ${action.absolutePath}`);
  for (const item of plan.conflicts) log(`  [conflict] ${item.name}: ${item.reason}`);
  if (!d.keyInProcess) log(`Configure a playbook-scoped key as ${plan.keyEnvVar} in the profile secret environment; never paste it into chat. Run 'apb hermes doctor <guid> --check' in that environment to verify tools.`);
}

// src/hermes-memory.js
var import_yaml6 = __toESM(require_dist(), 1);
import { readFile as readFile13 } from "node:fs/promises";
import { createHash as createHash8 } from "node:crypto";
import path16 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var GUID = /^(?:[a-f\d]{8,}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i;
var PROVIDER = "agentplaybooks-memory";
var LEGACY_PROVIDER = "agentplaybooks";
var PLUGIN_FILES = ["__init__.py", "client.py", "recall.py", "token_source.py", "config_schema.py", "plugin.yaml", "README.md", "LICENSE"];
var digest3 = (value) => value === null ? null : createHash8("sha256").update(value).digest("hex");
async function readOptional2(filename) {
  try {
    return await readFile13(filename, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function planHermesMemory(options = {}) {
  if (!GUID.test(options.playbook ?? "")) throw new Error("Pass the private memory playbook GUID.");
  const env = options.env ?? process.env;
  const profile = await hermesProfile({ ...options, env: options.hermesHome ? { ...env, HERMES_HOME: options.hermesHome } : env });
  const baseUrl = resolveBaseUrl(options.url, env);
  const url = new URL(baseUrl);
  const insecure = options.allowInsecureHttp === true;
  if (url.username || url.password || url.search || url.hash || !(url.protocol === "https:" || url.protocol === "http:" && (insecure || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Use HTTPS (HTTP is allowed only on localhost, or with --allow-insecure-http for an intranet instance).");
  }
  const shared = [...new Set((options.sharedPlaybooks ?? "").split(",").map((x) => x.trim()).filter(Boolean))];
  if (shared.some((guid) => !GUID.test(guid))) throw new Error("Shared playbooks must be comma-separated GUIDs.");
  const team = [...new Set((options.teamPlaybooks ?? "").split(",").map((x) => x.trim()).filter(Boolean))];
  if (team.some((guid) => !GUID.test(guid))) throw new Error("Team playbooks must be comma-separated GUIDs.");
  const fileActions = [], conflicts = [];
  const add = (name, old, content) => {
    if (old === content) return;
    fileActions.push({
      target: "hermes",
      kind: "memory-provider",
      name,
      path: `${profile.display}/${name}`,
      absolutePath: path16.join(profile.directory, name),
      action: old === null ? "create" : "merge",
      expectedHash: digest3(old),
      content
    });
  };
  const conflict2 = (name, reason) => conflicts.push({ kind: "memory-provider", name, reason });
  const configPath = path16.join(profile.directory, "config.yaml");
  const oldYaml = await readOptional2(configPath);
  const yaml = (0, import_yaml6.parseDocument)(oldYaml ?? "{}\n");
  if (yaml.errors.length || !(0, import_yaml6.isMap)(yaml.contents)) throw new Error("Hermes config.yaml must be a valid YAML mapping.");
  const memory = yaml.get("memory", true);
  if (memory !== void 0 && !(0, import_yaml6.isMap)(memory)) throw new Error("Hermes memory configuration must be a mapping.");
  const selected = yaml.getIn(["memory", "provider"]);
  if (selected && ![PROVIDER, LEGACY_PROVIDER, "builtin", "built-in", "none", "default"].includes(selected)) {
    conflict2("memory.provider", `The profile uses '${selected}'. Select AgentPlaybooks explicitly with 'hermes memory setup' before rerunning.`);
  }
  const disabled = yaml.getIn(["plugins", "disabled"]);
  if (disabled?.toJSON?.()?.includes(PROVIDER)) conflict2("plugins.disabled", "AgentPlaybooks Memory is disabled; enable it in Hermes before setup.");
  if (selected !== PROVIDER) {
    yaml.setIn(["memory", "provider"], PROVIDER);
    add("config.yaml", oldYaml, String(yaml));
  }
  const settingsName = "agentplaybooks/config.json";
  const oldSettings = await readOptional2(path16.join(profile.directory, settingsName));
  const settings = oldSettings === null ? {} : JSON.parse(oldSettings);
  const desired = { base_url: baseUrl, playbook_guid: options.playbook, shared_playbooks: shared.join(",") };
  if (team.length) desired.team_playbooks = team.join(",");
  if (url.protocol === "http:" && insecure) desired.allow_insecure_http = true;
  if (Object.entries(desired).some(([key, value]) => settings[key] !== void 0 && settings[key] !== value)) {
    conflict2(settingsName, "Existing memory settings differ. Edit them in 'hermes memory setup' to switch playbooks; no memory is migrated automatically.");
  }
  if (Object.entries(desired).some(([key, value]) => settings[key] !== value)) {
    add(settingsName, oldSettings, JSON.stringify({ ...settings, ...desired }, null, 2) + "\n");
  }
  const bundled = fileURLToPath2(new URL("../hermes-plugin/", import.meta.url));
  const source = fileURLToPath2(new URL("../../hermes-memory/agentplaybooks/", import.meta.url));
  const pluginDirectory = options.pluginDirectory ?? (await readOptional2(path16.join(bundled, "plugin.yaml")) !== null ? bundled : source);
  for (const name of PLUGIN_FILES) {
    const relative = `plugins/${PROVIDER}/${name}`;
    const content = await readFile13(path16.join(pluginDirectory, name), "utf8");
    const old = await readOptional2(path16.join(profile.directory, relative));
    if (old !== null && old !== content) conflict2(relative, "An installed plugin file differs; update through Hermes or reconcile it explicitly.");
    add(relative, old, content);
  }
  return {
    profile: profile.directory,
    fileActions,
    conflicts,
    changed: fileActions.length > 0,
    keyEnvVar: "AGENTPLAYBOOKS_MEMORY_API_KEY",
    playbook: options.playbook,
    keyPresentInEnvironment: Boolean(env.AGENTPLAYBOOKS_MEMORY_API_KEY)
  };
}
async function applyHermesMemory(plan) {
  if (plan.conflicts.length) throw new Error("Resolve memory setup conflicts before applying; no files were written.");
  for (const action of plan.fileActions) {
    if (digest3(await readOptional2(action.absolutePath)) !== action.expectedHash) {
      throw new Error(`Setup target changed after planning: ${action.path}. Rerun the plan.`);
    }
  }
  return applyAdapters(plan.fileActions, path16.join(plan.profile, ".agentplaybooks", "backups", `memory-${Date.now()}`));
}
function printHermesMemoryPlan(plan, log = console.log) {
  log(`Hermes memory: private playbook ${plan.playbook}`);
  log(`Profile: ${plan.profile}`);
  for (const action of plan.fileActions) log(`  ${action.action} ${action.path}`);
  for (const item of plan.conflicts) log(`  [conflict] ${item.name}: ${item.reason}`);
  log(`Credential: ${plan.keyEnvVar} (profile-scoped environment; never copied by this command).`);
  log("Use 'hermes memory setup' for credential setup, then 'hermes memory status' to verify.");
}

// src/hermes-bundle.js
import { spawnSync } from "node:child_process";
var import_yaml7 = __toESM(require_dist(), 1);
import { createHash as createHash9 } from "node:crypto";
import { access as access4, chmod as chmod3, mkdir as mkdir8, readFile as readFile14, rename as rename8, rm as rm2, writeFile as writeFile8 } from "node:fs/promises";
import os7 from "node:os";
import path17 from "node:path";
var GUID2 = /^(?:[a-f\d]{8,}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i;
var SAFE_PROFILE_NAME2 = /^[a-z0-9](?:[a-z0-9_-]{0,62}[a-z0-9])?$/;
var ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
var MEMORY_KEY_ENV = "AGENTPLAYBOOKS_MEMORY_API_KEY";
var HERMES_REQUIRES2 = ">=0.20.0";
var STATE_FILE = "state.json";
var digest4 = (value) => value === null ? null : createHash9("sha256").update(value).digest("hex");
async function readOptional3(filename) {
  try {
    return await readFile14(filename, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function exists(filename) {
  try {
    await access4(filename);
    return true;
  } catch {
    return false;
  }
}
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function assertBundleUrl(baseUrl, allowInsecureHttp = false) {
  const url = new URL(baseUrl);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === "https:" || url.protocol === "http:" && (allowInsecureHttp || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Use HTTPS (HTTP is allowed only on localhost, or with --allow-insecure-http for an intranet instance).");
  }
  return url;
}
function defaultManagedDir({ env = process.env, platform = process.platform, homedir = os7.homedir() } = {}) {
  const base = platform === "win32" && env.LOCALAPPDATA ? env.LOCALAPPDATA : path17.join(homedir, ".local", "share");
  return path17.join(base, "agentplaybooks", "hermes-managed");
}
async function fetchPlaybook(baseUrl, guid, { fetchImpl = fetch, apiKey } = {}) {
  if (!GUID2.test(guid ?? "")) throw new Error(`'${guid}' is not a playbook GUID.`);
  const response = await fetchImpl(`${baseUrl}/api/playbooks/${encodeURIComponent(guid)}?format=json`, {
    headers: { Accept: "application/json", ...apiKey ? { "X-API-Key": apiKey } : {} },
    redirect: "error"
  });
  if (response.status === 404) {
    throw new Error(apiKey ? `Playbook ${guid} was not found at ${baseUrl}, or the key may not read it. Use a user key of a collaborator, or a key of that playbook with playbooks:read, personas:read and skills:read.` : `Playbook ${guid} was not found at ${baseUrl}. Bundle and bot playbooks must be public or unlisted, or read with --key-env.`);
  }
  if (!response.ok) throw new Error(`Reading playbook ${guid} failed: HTTP ${response.status}`);
  return response.json();
}
function readBundleConfig(playbook) {
  const hermes = playbook?.config?.hermes ?? {};
  if (!isPlainObject(hermes)) throw new Error("The bundle's config.hermes must be an object.");
  for (const key of ["managed", "defaults", "env"]) {
    if (hermes[key] !== void 0 && !isPlainObject(hermes[key])) throw new Error(`config.hermes.${key} must be an object.`);
  }
  const env = hermes.env ?? {};
  for (const [name, value] of Object.entries(env)) {
    if (!ENV_NAME.test(name)) throw new Error(`config.hermes.env: '${name}' is not an environment variable name.`);
    if (typeof value !== "string" || /[\r\n]/.test(value)) throw new Error(`config.hermes.env.${name} must be a single-line string.`);
    if (name === MEMORY_KEY_ENV) throw new Error(`config.hermes.env must not carry ${MEMORY_KEY_ENV}; it is personal.`);
  }
  const guids = (key) => {
    const list = hermes[key] ?? [];
    if (!Array.isArray(list) || list.some((guid) => typeof guid !== "string" || !GUID2.test(guid))) {
      throw new Error(`config.hermes.${key} must be a list of playbook GUIDs.`);
    }
    return [...new Set(list)];
  };
  if (hermes.managed?.skills !== void 0 && !isPlainObject(hermes.managed.skills)) {
    throw new Error("config.hermes.managed.skills must be an object.");
  }
  const plugins = [];
  for (const entry of hermes.plugins ?? []) {
    const plugin = typeof entry === "string" ? { name: entry, source: entry } : entry;
    if (!isPlainObject(plugin) || typeof plugin.name !== "string" || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(plugin.name) || plugin.source !== void 0 && (typeof plugin.source !== "string" || /\s/.test(plugin.source)) || plugin.ref !== void 0 && !/^[0-9a-f]{40}$/.test(plugin.ref)) {
      throw new Error("config.hermes.plugins entries must be catalog names or { name, source, ref } with a 40-character commit.");
    }
    plugins.push({ name: plugin.name, source: plugin.source ?? plugin.name, ...plugin.ref ? { ref: plugin.ref } : {} });
  }
  const secrets = hermes.secrets ?? [];
  if (!Array.isArray(secrets) || secrets.some((name) => typeof name !== "string" || !ENV_NAME.test(name))) {
    throw new Error("config.hermes.secrets must be a list of environment variable names.");
  }
  for (const name of secrets) {
    if (name === MEMORY_KEY_ENV) throw new Error(`config.hermes.secrets must not list ${MEMORY_KEY_ENV}; it is personal.`);
    if (name in env) throw new Error(`config.hermes.secrets lists ${name}, which config.hermes.env also sets.`);
  }
  return {
    managed: hermes.managed ?? {},
    defaults: hermes.defaults ?? {},
    env,
    secrets: [...new Set(secrets)],
    bots: guids("bots"),
    sharedMemory: guids("shared_memory"),
    plugins
  };
}
var REVEAL_REFUSALS = {
  401: "the key was not accepted",
  403: "the key may not reveal it (it needs secrets:read on the bundle, an owner's or editor's key, the secret's reveal setting on, and an unexpired value)",
  404: "it is not in the bundle's vault"
};
async function revealBundleSecret(baseUrl, guid, name, { fetchImpl = fetch, apiKey }) {
  const response = await fetchImpl(`${baseUrl}/api/playbooks/${encodeURIComponent(guid)}/secrets/reveal/${encodeURIComponent(name)}`, {
    headers: { Accept: "application/json", "X-API-Key": apiKey },
    redirect: "error"
  });
  if (!response.ok) return { reason: REVEAL_REFUSALS[response.status] ?? `HTTP ${response.status}` };
  const payload = await response.json().catch(() => null);
  const value = payload?.value;
  if (typeof value !== "string" || value.length === 0 || /[\r\n]/.test(value)) {
    return { reason: "the vault returned no single-line value" };
  }
  return { value };
}
function asciiSlug(value) {
  return String(value ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64).replace(/-+$/g, "");
}
function skillFiles(skill, warnings = []) {
  if (typeof skill?.name !== "string" || !SAFE_SKILL_NAME2.test(skill.name)) {
    warnings.push(`Skipped skill '${String(skill?.name)}': not a safe lowercase kebab-case name.`);
    return null;
  }
  const document = skillFileContent(skill);
  if (document === null) {
    warnings.push(`Skipped skill '${skill.name}': it has no description.`);
    return null;
  }
  const files = [{ relativePath: "SKILL.md", content: document }];
  for (const file of skill.attachments ?? []) {
    if (!isSafeSkillFile(file?.filename)) {
      warnings.push(`Skipped file '${skill.name}/${String(file?.filename)}': not a safe path.`);
      continue;
    }
    files.push({ relativePath: file.filename, content: normalizeText(file.content ?? "") });
  }
  return { name: skill.name, files };
}
function yamlScalar2(value) {
  const text = String(value);
  return /^[A-Za-z0-9][A-Za-z0-9 ._\-/:]*$/.test(text) && !/:\s/.test(text) ? text : JSON.stringify(text);
}
function botDistribution(playbook, warnings = []) {
  const botConfig = isPlainObject(playbook?.config?.hermes) ? playbook.config.hermes : {};
  const profileName = typeof botConfig.profile_name === "string" ? botConfig.profile_name : asciiSlug(playbook?.name);
  if (!SAFE_PROFILE_NAME2.test(profileName) || profileName === "default") {
    throw new Error(`Bot playbook '${playbook?.name}' has no usable Hermes profile name; set config.hermes.profile_name.`);
  }
  const persona = typeof playbook?.persona_system_prompt === "string" ? normalizeText(playbook.persona_system_prompt).trim() : "";
  const instructions = typeof playbook?.instructions === "string" ? normalizeText(playbook.instructions).trim() : "";
  const soul = [persona && persona !== DEFAULT_PERSONA_PROMPT ? persona : "", instructions].filter(Boolean).join("\n\n");
  const files = [];
  if (soul) files.push({ path: "SOUL.md", content: `${soul}
` });
  const skills = [];
  for (const skill of playbook?.skills ?? []) {
    const entry = skillFiles(skill, warnings);
    if (!entry) continue;
    skills.push(entry.name);
    for (const file of entry.files) {
      files.push({ path: `skills/${entry.name}/${file.relativePath}`, content: file.content.endsWith("\n") ? file.content : `${file.content}
` });
    }
  }
  const owned = ["distribution.yaml", ...soul ? ["SOUL.md"] : [], ...skills.length ? ["skills/"] : []];
  const version = typeof botConfig.version === "string" ? botConfig.version : "1.0.0";
  const lines = [
    "# Generated by `apb hermes sync`. Edit the bot's playbook, not this file.",
    `name: ${yamlScalar2(profileName)}`,
    `version: ${yamlScalar2(version)}`,
    ...playbook?.description ? [`description: ${yamlScalar2(String(playbook.description).replace(/\s+/g, " ").slice(0, 300))}`] : [],
    `hermes_requires: ${yamlScalar2(HERMES_REQUIRES2)}`,
    "distribution_owned:",
    ...owned.map((entry) => `  - ${entry}`)
  ];
  files.unshift({ path: "distribution.yaml", content: `${lines.join("\n")}
` });
  const mcpServers = {};
  for (const server of playbook?.mcp_servers ?? []) {
    const definition = typeof server?.name === "string" ? localMcpDefinition(server) : null;
    if (definition) mcpServers[server.name] = definition;
    else if (server?.name) warnings.push(`Bot '${profileName}': MCP server '${server.name}' has no local equivalent; skipped.`);
  }
  return { guid: playbook.guid, name: playbook.name, profileName, skills, files, mcpServers };
}
function renderEnv(values) {
  const lines = ["# Generated by `apb hermes sync`. Replaced on every sync."];
  for (const [name, value] of Object.entries(values).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`${name}=${/[\s#"'$]/.test(value) ? JSON.stringify(value) : value}`);
  }
  return `${lines.join("\n")}
`;
}
function parseEnv(content) {
  const values = {};
  for (const line of normalizeText(content ?? "").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2];
    if (value.startsWith('"') && value.endsWith('"')) {
      try {
        value = JSON.parse(value);
      } catch {
      }
    }
    values[match[1]] = value;
  }
  return values;
}
function mergeDefaults(existingYaml, defaults, extra = {}) {
  const document = (0, import_yaml7.parseDocument)(existingYaml ?? "{}\n");
  if (!document.errors.length && document.contents === null) document.contents = document.createNode({});
  if (document.errors.length || !(0, import_yaml7.isMap)(document.contents)) throw new Error("Hermes config.yaml must be a valid YAML mapping.");
  let changed = false;
  const walk2 = (value, keys) => {
    if (isPlainObject(value) && Object.keys(value).length > 0) {
      for (const [key, child] of Object.entries(value)) walk2(child, [...keys, key]);
      return;
    }
    if (keys.length === 0 || document.hasIn(keys)) return;
    document.setIn(keys, value);
    changed = true;
  };
  walk2(defaults, []);
  for (const directory of extra.externalDirs ?? []) {
    const current = document.getIn(["skills", "external_dirs"]);
    const list = current?.toJSON?.() ?? current;
    if (Array.isArray(list)) {
      if (list.includes(directory)) continue;
      document.setIn(["skills", "external_dirs"], [...list, directory]);
    } else if (current === void 0 || current === null) {
      document.setIn(["skills", "external_dirs"], [directory]);
    } else {
      continue;
    }
    changed = true;
  }
  for (const [name, definition] of Object.entries(extra.mcpServers ?? {})) {
    if (document.hasIn(["mcp_servers", name])) continue;
    document.setIn(["mcp_servers", name], definition);
    changed = true;
  }
  return changed ? String(document) : null;
}
function recordedSource(manifest) {
  try {
    const document = (0, import_yaml7.parseDocument)(manifest ?? "");
    const value = document.get("source");
    return typeof value === "string" && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}
function sameSource(recorded, source) {
  if (!recorded) return false;
  const normalize = (value) => {
    const resolved = trimEndCharacters(path17.resolve(value), "\\/");
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
  };
  return normalize(recorded) === normalize(source);
}
function findHermesBinary(home, explicit) {
  if (explicit) return explicit;
  const candidates = process.platform === "win32" ? [path17.join(home, "hermes-agent", "venv", "Scripts", "hermes.exe")] : [path17.join(home, "hermes-agent", "venv", "bin", "hermes")];
  return candidates;
}
async function planHermesSync(options = {}) {
  const env = options.env ?? process.env;
  const baseUrl = resolveBaseUrl(options.url, env);
  const insecure = options.allowInsecureHttp === true;
  assertBundleUrl(baseUrl, insecure);
  if (!GUID2.test(options.bundle ?? "")) throw new Error("Pass the bundle playbook GUID.");
  if (options.memory !== void 0 && !GUID2.test(options.memory)) throw new Error("--memory must be the GUID of a private memory playbook.");
  let apiKey;
  if (options.keyEnv !== void 0) {
    if (!ENV_NAME.test(options.keyEnv)) throw new Error("--key-env must name an environment variable.");
    apiKey = env[options.keyEnv];
    if (!apiKey) throw new Error(`No key in ${options.keyEnv}; set it in this environment first.`);
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const home = await hermesProfile({ env: options.hermesHome ? { ...env, HERMES_HOME: options.hermesHome } : env });
  const managedDir = path17.resolve(options.managedDir ?? defaultManagedDir({ env }));
  const warnings = [];
  const bundle = await fetchPlaybook(baseUrl, options.bundle, { fetchImpl, apiKey });
  const config = readBundleConfig(bundle);
  const skills = [];
  for (const skill of bundle.skills ?? []) {
    const entry = skillFiles(skill, warnings);
    if (entry) skills.push(entry);
  }
  const bots = [];
  for (const guid of config.bots) {
    const playbook = await fetchPlaybook(baseUrl, guid, { fetchImpl, apiKey });
    const bot = botDistribution(playbook, warnings);
    if (bots.some((other) => other.profileName === bot.profileName)) {
      throw new Error(`Two bots map to the Hermes profile '${bot.profileName}'.`);
    }
    bots.push(bot);
  }
  const managed = structuredClone(config.managed);
  const skillsDir = path17.join(managedDir, "skills");
  managed.skills = { ...managed.skills ?? {} };
  managed.skills.external_dirs = [.../* @__PURE__ */ new Set([...managed.skills.external_dirs ?? [], skillsDir])];
  if (options.memory) managed.memory = { ...managed.memory ?? {}, provider: "agentplaybooks-memory" };
  const managedConfig = [
    `# Generated by \`apb hermes sync\` from ${baseUrl}/playbooks/${bundle.guid}`,
    "# (Hermes managed scope). Edit the bundle playbook, not this file: it is",
    "# replaced on every sync.",
    (0, import_yaml7.stringify)(managed, { lineWidth: 0 })
  ].join("\n");
  const previousEnv = parseEnv(await readOptional3(path17.join(managedDir, ".env")));
  const previousState = JSON.parse(await readOptional3(path17.join(managedDir, STATE_FILE)) ?? "{}");
  const envValues = { ...previousEnv };
  for (const name of previousState.bundleEnv ?? []) {
    if (!(name in config.env)) delete envValues[name];
  }
  Object.assign(envValues, config.env);
  const fileNames = /* @__PURE__ */ new Set();
  if (options.envFile) {
    const fileContent = await readOptional3(path17.resolve(options.envFile));
    if (fileContent === null) warnings.push(`--env-file ${options.envFile} is not readable; previously synced values are kept.`);
    else {
      const fileValues = parseEnv(fileContent);
      for (const name of Object.keys(fileValues)) fileNames.add(name);
      for (const name of Object.keys(fileValues)) {
        if (name in config.env) warnings.push(`--env-file sets ${name}, which the bundle also sets; the file wins.`);
      }
      Object.assign(envValues, fileValues);
    }
  }
  for (const name of previousState.bundleSecrets ?? []) {
    if (!config.secrets.includes(name)) delete envValues[name];
  }
  const secretsFetched = [];
  if (config.secrets.length && !apiKey) {
    warnings.push(`config.hermes.secrets lists ${config.secrets.length} secret(s); they are read only with --key-env. Previously synced values are kept.`);
  } else {
    for (const name of config.secrets) {
      const result = await revealBundleSecret(baseUrl, bundle.guid ?? options.bundle, name, { fetchImpl, apiKey });
      if (result.value === void 0) {
        warnings.push(`Secret ${name} was not read: ${result.reason}.${name in previousEnv ? " The previous value is kept." : ""}`);
        continue;
      }
      if (fileNames.has(name)) {
        warnings.push(`--env-file sets ${name}, which the bundle's vault also provides; the vault wins.`);
      }
      envValues[name] = result.value;
      secretsFetched.push(name);
    }
  }
  let memoryKeySource = null;
  if (options.memory) {
    if (env[MEMORY_KEY_ENV]) {
      envValues[MEMORY_KEY_ENV] = env[MEMORY_KEY_ENV];
      memoryKeySource = "environment";
    } else if (previousEnv[MEMORY_KEY_ENV]) {
      envValues[MEMORY_KEY_ENV] = previousEnv[MEMORY_KEY_ENV];
      memoryKeySource = "kept";
    } else warnings.push(`No ${MEMORY_KEY_ENV} in the environment or the managed .env: personal memory stays unavailable until it is set.`);
  }
  const profiles = [{ name: "default", directory: home.directory }];
  const installs = [];
  for (const bot of bots) {
    const profileDir = path17.join(home.directory, "profiles", bot.profileName);
    const source = path17.join(managedDir, "bots", bot.profileName);
    const manifest = await readOptional3(path17.join(profileDir, "distribution.yaml"));
    if (manifest === null && await exists(path17.join(home.directory, "profiles", ".deleted", bot.profileName))) {
      warnings.push(`Bot '${bot.profileName}' was deleted on this machine; it is not reinstalled.`);
      continue;
    }
    if (manifest === null && await exists(profileDir)) {
      warnings.push(`Profile '${bot.profileName}' exists but was not installed from a distribution; it is left alone.`);
      continue;
    }
    let action = manifest === null ? "install" : "update";
    if (manifest !== null && !sameSource(recordedSource(manifest), source)) action = "reinstall";
    installs.push({ profileName: bot.profileName, source, action });
    profiles.push({ name: bot.profileName, directory: profileDir });
  }
  if (env.HERMES_MANAGED_DIR !== managedDir) {
    warnings.push(`HERMES_MANAGED_DIR is not set to ${managedDir} in this environment; Hermes reads the managed layer only when it is.`);
  }
  return {
    url: baseUrl,
    insecure,
    bundle: { guid: bundle.guid, name: bundle.name },
    hermesHome: home.directory,
    hermesBin: findHermesBinary(home.directory, options.hermesBin),
    managedDir,
    managedConfig,
    managedEnv: renderEnv(envValues),
    envNames: Object.keys(envValues).sort(),
    bundleEnv: Object.keys(config.env).sort(),
    bundleSecrets: [...config.secrets].sort(),
    secretsFetched,
    memoryKeySource,
    skills,
    bots,
    installs,
    defaults: config.defaults,
    profiles,
    memory: options.memory ? { playbook: options.memory, shared: config.sharedMemory } : null,
    plugins: config.plugins.filter((plugin) => {
      if (plugin.name === "agentplaybooks-memory") {
        warnings.push("config.hermes.plugins lists agentplaybooks-memory; it is installed by --memory instead.");
        return false;
      }
      return true;
    }),
    warnings
  };
}
function publicSyncPlan(plan) {
  return {
    url: plan.url,
    bundle: plan.bundle,
    hermesHome: plan.hermesHome,
    managedDir: plan.managedDir,
    envNames: plan.envNames,
    secrets: plan.secretsFetched ?? [],
    memoryKeySource: plan.memoryKeySource,
    skills: plan.skills.map((skill) => skill.name),
    bots: plan.bots.map((bot) => ({ guid: bot.guid, name: bot.name, profile: bot.profileName, skills: bot.skills })),
    installs: plan.installs,
    plugins: (plan.plugins ?? []).map((plugin) => plugin.name),
    memory: plan.memory,
    warnings: plan.warnings
  };
}
function printHermesSyncPlan(plan, log = console.log) {
  log(`Hermes bundle '${plan.bundle.name}' (${plan.bundle.guid}) from ${plan.url}`);
  log(`  managed layer: ${plan.managedDir}`);
  log(`    config.yaml, .env (${plan.envNames.length ? plan.envNames.join(", ") : "no variables"})`);
  if (plan.secretsFetched?.length) log(`    from the bundle's vault: ${plan.secretsFetched.join(", ")}`);
  log(`    ${plan.skills.length} skill(s)${plan.skills.length ? `: ${plan.skills.map((skill) => skill.name).join(", ")}` : ""}`);
  for (const install of plan.installs) log(`  bot: ${install.action} profile '${install.profileName}'`);
  if (plan.plugins?.length) log(`  plugins (installed where missing): ${plan.plugins.map((plugin) => plugin.name).join(", ")}`);
  if (Object.keys(plan.defaults).length) log(`  defaults merged where unset into ${plan.profiles.length} profile(s)`);
  if (plan.memory) log(`  personal memory ${plan.memory.playbook}${plan.memory.shared.length ? `, shared: ${plan.memory.shared.join(", ")}` : ""}`);
  for (const warning of plan.warnings) log(`  ! ${warning}`);
}
async function writeAtomic(filename, content, mode) {
  await mkdir8(path17.dirname(filename), { recursive: true });
  const temporary = path17.join(path17.dirname(filename), `.${path17.basename(filename)}.${process.pid}.tmp`);
  await writeFile8(temporary, content, { encoding: "utf8", ...mode ? { mode } : {} });
  await rename8(temporary, filename);
  if (mode) await chmod3(filename, mode).catch(() => {
  });
}
async function replaceDirectory(directory, files) {
  const staging = `${directory}.staging-${process.pid}`;
  const previous = `${directory}.previous-${process.pid}`;
  await rm2(staging, { recursive: true, force: true });
  for (const file of files) {
    const target = path17.join(staging, ...file.path.split("/"));
    await mkdir8(path17.dirname(target), { recursive: true });
    await writeFile8(target, file.content, "utf8");
  }
  await mkdir8(staging, { recursive: true });
  const hadPrevious = await exists(directory);
  if (hadPrevious) await rename8(directory, previous);
  try {
    await rename8(staging, directory);
  } catch (error) {
    if (hadPrevious) await rename8(previous, directory);
    throw error;
  }
  if (hadPrevious) await rm2(previous, { recursive: true, force: true });
}
function defaultRunHermes(binary, args, { home }) {
  const candidates = Array.isArray(binary) ? binary : [binary];
  let lastError = null;
  for (const candidate of [...candidates, "hermes"]) {
    const result = spawnSync(candidate, args, {
      env: { ...process.env, HERMES_HOME: home },
      encoding: "utf8",
      timeout: 6e5,
      windowsHide: true
    });
    if (result.error?.code === "ENOENT") {
      lastError = result.error;
      continue;
    }
    return { status: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
  }
  throw new Error(`Hermes was not found (${lastError?.message ?? "no candidate"}). Pass --hermes-bin.`);
}
async function applyHermesSync(plan, { runHermes = defaultRunHermes } = {}) {
  const written = [];
  const failures = [];
  await mkdir8(plan.managedDir, { recursive: true });
  await writeAtomic(path17.join(plan.managedDir, "config.yaml"), plan.managedConfig);
  await writeAtomic(path17.join(plan.managedDir, ".env"), plan.managedEnv, 384);
  written.push("config.yaml", ".env");
  const skillFilesFlat = plan.skills.flatMap((skill) => skill.files.map((file) => ({
    path: `${skill.name}/${file.relativePath}`,
    content: file.content.endsWith("\n") ? file.content : `${file.content}
`
  })));
  await replaceDirectory(path17.join(plan.managedDir, "skills"), skillFilesFlat);
  written.push(`skills/ (${plan.skills.length})`);
  for (const bot of plan.bots) {
    await replaceDirectory(path17.join(plan.managedDir, "bots", bot.profileName), bot.files);
  }
  const installed = [];
  for (const install of plan.installs) {
    const args = install.action === "update" ? ["profile", "update", install.profileName, "-y"] : [
      "profile",
      "install",
      install.source,
      "--name",
      install.profileName,
      ...install.action === "reinstall" ? ["--force"] : [],
      "-y"
    ];
    const result = runHermes(plan.hermesBin, args, { home: plan.hermesHome });
    if (result.status === 0) installed.push(`${install.action} ${install.profileName}`);
    else failures.push(`hermes ${args.slice(0, 2).join(" ")} ${install.profileName} exited ${result.status}: ${result.output.trim().split("\n").slice(-3).join(" | ")}`);
  }
  const plugins = [];
  for (const profile of plan.profiles) {
    if (!await exists(profile.directory)) continue;
    for (const plugin of plan.plugins ?? []) {
      if (await exists(path17.join(profile.directory, "plugins", plugin.name))) continue;
      const args = [
        ...profile.name === "default" ? [] : ["-p", profile.name],
        "plugins",
        "install",
        plugin.source,
        "--enable",
        ...plugin.ref ? ["--ref", plugin.ref] : []
      ];
      const result = runHermes(plan.hermesBin, args, { home: plan.hermesHome });
      if (result.status === 0) plugins.push(`${profile.name}: ${plugin.name}`);
      else failures.push(`plugin ${plugin.name} in ${profile.name} exited ${result.status}: ${result.output.trim().split("\n").slice(-2).join(" | ")}`);
    }
  }
  for (const profile of plan.profiles) {
    if (profile.name !== "default" && !await exists(profile.directory)) continue;
    const bot = plan.bots.find((entry) => entry.profileName === profile.name);
    const configPath = path17.join(profile.directory, "config.yaml");
    try {
      const merged = mergeDefaults(await readOptional3(configPath), plan.defaults, {
        mcpServers: bot?.mcpServers,
        externalDirs: [path17.join(plan.managedDir, "skills")]
      });
      if (merged !== null) {
        await writeAtomic(configPath, merged);
        written.push(`${profile.name}/config.yaml`);
      }
    } catch (error) {
      failures.push(`${profile.name}/config.yaml: ${error.message}`);
    }
  }
  const memory = [];
  if (plan.memory) {
    for (const profile of plan.profiles) {
      if (!await exists(profile.directory)) continue;
      try {
        const memoryPlan = await planHermesMemory({
          playbook: plan.memory.playbook,
          hermesHome: profile.directory,
          sharedPlaybooks: plan.memory.shared.join(","),
          url: plan.url,
          allowInsecureHttp: plan.insecure
        });
        if (memoryPlan.conflicts.length) {
          failures.push(`${profile.name} memory: ${memoryPlan.conflicts.map((conflict2) => conflict2.reason).join("; ")}`);
          continue;
        }
        if (memoryPlan.fileActions.length) await applyHermesMemory(memoryPlan);
        memory.push(profile.name);
      } catch (error) {
        failures.push(`${profile.name} memory: ${error.message}`);
      }
    }
  }
  const state = {
    version: 1,
    url: plan.url,
    bundle: plan.bundle,
    syncedAt: (/* @__PURE__ */ new Date()).toISOString(),
    digest: digest4(plan.managedConfig),
    bundleEnv: plan.bundleEnv,
    bundleSecrets: plan.bundleSecrets ?? [],
    skills: plan.skills.map((skill) => skill.name),
    bots: plan.bots.map((bot) => ({ guid: bot.guid, profile: bot.profileName })),
    failures
  };
  await writeAtomic(path17.join(plan.managedDir, STATE_FILE), `${JSON.stringify(state, null, 2)}
`);
  return { written, installed, plugins, memory, failures };
}

// src/adopt.js
var import_yaml8 = __toESM(require_dist(), 1);
import { readFile as readFile15, writeFile as writeFile9, rename as rename9 } from "node:fs/promises";
import path18 from "node:path";
var CREDENTIAL_KEY = /(api[_-]?key|secret|token|password|passwd|credential|auth)/i;
var NOT_A_VALUE = /^(\s*|\$\{.*\}|\$[A-Za-z_][A-Za-z0-9_]*|env:.*|vault:.*|\*+|x{3,}|\.{3}|<.*>|your[-_].*|changeme|placeholder|redacted|dummy|todo)$/i;
var EXPANSION_SUPPORT = {
  claude: "documented",
  hermes: "documented",
  portable: "documented",
  cursor: "undocumented",
  codex: "unsupported",
  generic: "unknown"
};
function variableNameFor(keyPath, prefix = "") {
  const key = keyPath[keyPath.length - 1] ?? "secret";
  const cleaned = String(key).replace(/^x[-_]/i, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toUpperCase();
  const name = cleaned.length > 0 ? cleaned : "SECRET";
  return `${prefix}${/^[A-Za-z_]/.test(name) ? name : `S_${name}`}`;
}
function isCredentialLeaf(keyPath, value) {
  if (typeof value !== "string" || NOT_A_VALUE.test(value)) return false;
  return keyPath.some((key) => CREDENTIAL_KEY.test(String(key)));
}
function walkForCredentials(value, keyPath, found) {
  if (value === null || value === void 0) return found;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkForCredentials(item, [...keyPath, index], found));
    return found;
  }
  if (typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      walkForCredentials(child, [...keyPath, key], found);
    }
    return found;
  }
  if (isCredentialLeaf(keyPath, value)) found.push({ keyPath, value });
  return found;
}
function parseConfig(source, content) {
  if (/\.ya?ml$/i.test(source)) {
    const document = (0, import_yaml8.parseDocument)(content, { strict: false });
    if (document.errors.length > 0 || !(0, import_yaml8.isMap)(document.contents)) return null;
    return { format: "yaml", data: document.toJSON() };
  }
  if (/\.toml$/i.test(source)) return { format: "toml", data: null };
  try {
    return { format: "json", data: JSON.parse(content) };
  } catch {
    return null;
  }
}
function planAdoption(inventory, { prefix = "" } = {}) {
  const byValue = /* @__PURE__ */ new Map();
  const skipped = [];
  for (const config of inventory.mcpConfigs) {
    const parsed = parseConfig(config.source, normalizeText(config.content));
    if (parsed === null) {
      skipped.push({ source: config.source, reason: "Configuration could not be parsed." });
      continue;
    }
    if (parsed.format === "toml") {
      skipped.push({ source: config.source, reason: "TOML configuration is not rewritten yet; adopt the value by hand or use 'secrets run'." });
      continue;
    }
    for (const { keyPath, value } of walkForCredentials(parsed.data, [], [])) {
      const entry = byValue.get(value) ?? { name: null, value, occurrences: [] };
      entry.occurrences.push({
        source: config.source,
        platform: config.platform,
        format: parsed.format,
        keyPath,
        expansion: EXPANSION_SUPPORT[config.platform] ?? "unknown"
      });
      byValue.set(value, entry);
    }
  }
  const used = /* @__PURE__ */ new Set();
  const secrets = [];
  for (const entry of byValue.values()) {
    let name = variableNameFor(entry.occurrences[0].keyPath, prefix);
    let suffix = 2;
    while (used.has(name)) name = `${variableNameFor(entry.occurrences[0].keyPath, prefix)}_${suffix++}`;
    used.add(name);
    secrets.push({ ...entry, name });
  }
  secrets.sort((a, b) => a.name.localeCompare(b.name));
  return { secrets, skipped };
}
function publicAdoption(plan) {
  return {
    secrets: plan.secrets.map((secret) => ({
      name: secret.name,
      length: secret.value.length,
      occurrences: secret.occurrences.map((item) => ({
        source: item.source,
        key: item.keyPath.join("."),
        expansion: item.expansion
      }))
    })),
    skipped: plan.skipped
  };
}
function setIn(target, keyPath, value) {
  let cursor = target;
  for (const key of keyPath.slice(0, -1)) cursor = cursor?.[key];
  if (cursor === void 0 || cursor === null) return false;
  cursor[keyPath[keyPath.length - 1]] = value;
  return true;
}
function rewriteConfig(content, format, occurrences, names) {
  const normalized = normalizeText(content);
  if (format === "yaml") {
    const document2 = (0, import_yaml8.parseDocument)(normalized, { strict: false });
    if (document2.errors.length > 0 || !(0, import_yaml8.isMap)(document2.contents)) return null;
    for (const [index, occurrence] of occurrences.entries()) {
      if (document2.getIn(occurrence.keyPath) === void 0) return null;
      document2.setIn(occurrence.keyPath, `\${${names[index]}}`);
    }
    const serialized = document2.toString({ lineWidth: 0 });
    return serialized.endsWith("\n") ? serialized : `${serialized}
`;
  }
  let document;
  try {
    document = JSON.parse(normalized);
  } catch {
    return null;
  }
  for (const [index, occurrence] of occurrences.entries()) {
    if (!setIn(document, occurrence.keyPath, `\${${names[index]}}`)) return null;
  }
  return `${JSON.stringify(document, null, 2)}
`;
}
async function applyRewrite(absolutePath, content) {
  const temporary = path18.join(path18.dirname(absolutePath), `.${path18.basename(absolutePath)}.${process.pid}.tmp`);
  await writeFile9(temporary, content, { encoding: "utf8", mode: 384 });
  await rename9(temporary, absolutePath);
}
async function readConfigForRewrite(absolutePath) {
  return normalizeText(await readFile15(absolutePath, "utf8"));
}
async function inventoryForAdoption({ global = false, root } = {}) {
  return global ? discoverGlobal() : discover(root);
}

// src/secrets.js
import { spawn as spawn2 } from "node:child_process";
import path19 from "node:path";
import { readFile as readFile16 } from "node:fs/promises";
var SECRET_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
async function savePlaybookKey(url, guid, apiKey, homedir) {
  const credentials = await loadCredentials(homedir);
  const remote = credentials.remotes[url] ?? {};
  remote.playbookKeys = { ...remote.playbookKeys ?? {}, [guid]: apiKey };
  credentials.remotes[url] = remote;
  await saveCredentials(credentials, homedir);
}
async function resolvePlaybookKey(url, guid, { env = process.env, homedir } = {}) {
  if (env.AGENTPLAYBOOKS_PLAYBOOK_KEY) return env.AGENTPLAYBOOKS_PLAYBOOK_KEY;
  const credentials = await loadCredentials(homedir);
  return credentials.remotes[url]?.playbookKeys?.[guid] ?? null;
}
async function listVaultSecrets(url, guid, playbookKey, { fetchImpl } = {}) {
  const secrets = await request(url, `/api/playbooks/${guid}/secrets`, { apiKey: playbookKey, fetchImpl });
  return Array.isArray(secrets) ? secrets : [];
}
function reconcileSecrets(manifestSecrets, vaultSecrets, env) {
  const vault = new Map(vaultSecrets.map((secret) => [secret.name, secret]));
  const rows = [];
  const seen = /* @__PURE__ */ new Set();
  for (const required of manifestSecrets) {
    seen.add(required.name);
    const stored = vault.get(required.name);
    rows.push({
      name: required.name,
      ref: required.ref,
      required: required.required !== false,
      inEnvironment: Boolean(env[required.name]),
      inVault: Boolean(stored),
      revealable: stored ? Boolean(stored.allow_api_key_reveal) : false,
      expiresAt: stored?.expires_at ?? null
    });
  }
  for (const stored of vaultSecrets) {
    if (seen.has(stored.name)) continue;
    rows.push({
      name: stored.name,
      ref: null,
      required: false,
      inEnvironment: Boolean(env[stored.name]),
      inVault: true,
      revealable: Boolean(stored.allow_api_key_reveal),
      expiresAt: stored.expires_at ?? null,
      vaultOnly: true
    });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}
async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}
async function resolveSecretValue({ fromEnv, env = process.env } = {}) {
  if (fromEnv) {
    const value2 = env[fromEnv];
    if (!value2) throw new Error(`Environment variable ${fromEnv} is empty or unset.`);
    return { value: value2, origin: `environment variable ${fromEnv}` };
  }
  if (process.stdin.isTTY) {
    throw new Error("No value on stdin. Pipe the value in (for example `pass show api | apb secrets push NAME`) or use --from-env NAME.");
  }
  const value = (await readStdin()).replace(/\r?\n$/, "");
  if (!value) throw new Error("Nothing was received on stdin.");
  return { value, origin: "stdin" };
}
function assertSecretName(name) {
  if (!SECRET_NAME_PATTERN.test(name)) {
    throw new Error(`'${name}' is not a valid secret name. Use letters, digits and underscores, starting with a letter or underscore.`);
  }
}
async function createOrRotateSecret(url, guid, playbookKey, { name, value, existing, category, description, fetchImpl }) {
  if (existing) {
    return request(url, `/api/playbooks/${guid}/secrets/${encodeURIComponent(name)}`, {
      method: "PUT",
      apiKey: playbookKey,
      fetchImpl,
      body: { value }
    });
  }
  return request(url, `/api/playbooks/${guid}/secrets`, {
    method: "POST",
    apiKey: playbookKey,
    fetchImpl,
    body: {
      name,
      value,
      ...category ? { category } : {},
      ...description ? { description } : {}
    }
  });
}
async function revealSecret(url, guid, playbookKey, name, { fetchImpl } = {}) {
  const payload = await request(url, `/api/playbooks/${guid}/secrets/reveal/${encodeURIComponent(name)}`, {
    apiKey: playbookKey,
    fetchImpl
  });
  const value = payload?.value ?? payload?.secret ?? payload?.plaintext;
  if (typeof value !== "string") throw new Error(`The reveal endpoint returned no value for ${name}.`);
  return value;
}
async function buildRunEnvironment(url, guid, playbookKey, names, { fetchImpl, baseEnv = process.env } = {}) {
  const injected = {};
  const skipped = [];
  for (const name of names) {
    if (baseEnv[name]) {
      skipped.push({ name, reason: "already set in this environment" });
      continue;
    }
    try {
      injected[name] = await revealSecret(url, guid, playbookKey, name, { fetchImpl });
    } catch (error) {
      skipped.push({ name, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return { injected, skipped };
}
function runWithEnvironment(command, args, injected) {
  return new Promise((resolve, reject) => {
    const child = spawn2(command, args, {
      stdio: "inherit",
      shell: false,
      env: { ...process.env, ...injected }
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => resolve({ code: code ?? 0, signal }));
  });
}
async function readManifestSecrets(root) {
  try {
    const manifest = JSON.parse(await readFile16(path19.join(root, "agentplaybook.json"), "utf8"));
    const secrets = manifest?.spec?.secrets;
    return Array.isArray(secrets) ? secrets : [];
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw new Error(`Cannot read agentplaybook.json: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// src/prompt.js
import readline2 from "node:readline";
import { Writable } from "node:stream";
async function readToEnd(input) {
  const chunks = [];
  for await (const chunk of input) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8").trim();
}
function readLine(rl, question) {
  return new Promise((resolve, reject) => {
    let answered = false;
    rl.on("close", () => {
      if (!answered) reject(new Error("Cancelled; nothing was entered."));
    });
    rl.question(question, (answer) => {
      answered = true;
      resolve(answer.trim());
    });
  }).finally(() => rl.close());
}
async function promptForKey(question, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY) return readToEnd(input);
  output.write(question);
  const discard = new Writable({ write(_chunk, _encoding, callback) {
    callback();
  } });
  const rl = readline2.createInterface({ input, output: discard, terminal: true, historySize: 0 });
  try {
    return await readLine(rl, "");
  } finally {
    output.write("\n");
  }
}
async function promptForLine(question, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY) return readToEnd(input);
  return readLine(readline2.createInterface({ input, output }), question);
}

// src/audit.js
var EXPORT_FORMATS = /* @__PURE__ */ new Set(["json", "jsonl", "ndjson", "csv"]);
function auditQueryFromFlags(flags) {
  const query = {};
  const format = flags.get("--format");
  if (typeof format === "string") query.format = format === "ndjson" ? "jsonl" : format;
  const since = flags.get("--since");
  if (typeof since === "string") query.since = since;
  const until = flags.get("--until");
  if (typeof until === "string") query.until = until;
  const actor = flags.get("--actor");
  if (typeof actor === "string") query.actor = actor;
  const action = flags.get("--action") ?? flags.get("--operation");
  if (typeof action === "string") query.action = action;
  const secret = flags.get("--secret");
  if (typeof secret === "string") query.secret = secret;
  const limit = flags.get("--limit");
  if (typeof limit === "string") query.limit = limit;
  return query;
}
function queryString(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== "") params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}
async function fetchAuditExport(url, apiKey, guid, query, { fetchImpl = fetch } = {}) {
  const path21 = `/api/playbooks/${guid}/audit/export${queryString(query)}`;
  const response = await fetchImpl(`${url}${path21}`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const text = await response.text();
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      message = JSON.parse(text).error || message;
    } catch {
    }
    const error = new Error(`GET ${path21} failed: ${message}`);
    error.status = response.status;
    throw error;
  }
  return text;
}
async function fetchAuditVerify(url, apiKey, guid, { fetchImpl = fetch } = {}) {
  const path21 = `/api/playbooks/${guid}/audit/verify`;
  const response = await fetchImpl(`${url}${path21}`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
  }
  if (!response.ok && response.status !== 409) {
    const message = payload?.error || `HTTP ${response.status}`;
    const error = new Error(`GET ${path21} failed: ${message}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}
async function fetchAuditPurge(url, apiKey, guid, days, { fetchImpl } = {}) {
  return await request(url, `/api/playbooks/${guid}/audit/purge`, {
    method: "POST",
    apiKey,
    body: days ? { days } : {},
    fetchImpl
  });
}
function resolveAuditGuids(positional, flags) {
  const fromFlag = typeof flags.get("--playbook") === "string" ? flags.get("--playbook") : null;
  const fromPositional = positional[1] || null;
  return fromFlag || fromPositional || null;
}
async function collectExportGuids(url, apiKey, requested, { fetchImpl } = {}) {
  if (requested) return [requested];
  const playbooks = await listPlaybooks(url, apiKey, { fetchImpl });
  return playbooks.filter((playbook) => playbook.current_user_role === "owner" || playbook.current_user_role === "auditor").map((playbook) => playbook.guid).filter(Boolean);
}
function validateExportFormat(format) {
  if (!format) return "jsonl";
  if (!EXPORT_FORMATS.has(format)) throw new Error("format must be jsonl or csv (json is also accepted).");
  return format === "ndjson" ? "jsonl" : format;
}
async function requireUserKey(url) {
  const apiKey = await resolveApiKey(url);
  if (!apiKey) {
    throw new Error(`No API key for ${url}. Run 'agentplaybooks login' or set AGENTPLAYBOOKS_API_KEY.`);
  }
  return apiKey;
}

// src/cli.js
var HELP = `AgentPlaybooks CLI

Usage:
  agentplaybooks connection check [--url=<base>] [--key-env=<VAR>] [--anonymous] [--json]
  agentplaybooks doctor [path] [--json] [--strict] [--global] [--include-vendored] [--target=ros2]
  agentplaybooks sync [path] [--apply] [--json] [--target=<types>] [--profile=<bot>]
  agentplaybooks sync --global [--apply] [--json] [--target=<types>] [--include-vendored]
  agentplaybooks plugin export [path] [--output=<directory>] [--apply] [--json]
  agentplaybooks plugin import <plugin-directory> [path] [--apply] [--json]
  agentplaybooks connect <guid>[,<guid>...] [path] [--apply] [--json] [--target=<types>]
                                [--name=<entry>] [--key-env=<VAR>] [--key-header=<H>]
                                [--profile=<bot>] [--hermes-home=<directory>]
  agentplaybooks connect --account [path] [--apply] [--json] [--target=<types>]
  agentplaybooks login [--url=<base>]
  agentplaybooks login --entra [--url=<base>] [--login-hint=<upn>]
  agentplaybooks token --entra [--url=<base>] [--json]
  agentplaybooks whoami --entra [--url=<base>] [--json]
  agentplaybooks memory setup <guid> --target=hermes [--hermes-home=<directory>]
                             [--profile=<bot>] [--shared=<guids>] [--team=<guids>] [--url=<base>] [--allow-insecure-http]
                             [--apply] [--json]
  agentplaybooks mcp stdio --url=<MCP endpoint> [--key-env=<variable>] [--entra]
  agentplaybooks hermes setup <guid> [path] [--profile=<bot>] [--hermes-home=<directory>]
                             [--tools-only] [--key-env=<VAR>] [--url=<base>] [--hermes-bin=<path>]
                             [--allow-insecure-http] [--apply] [--check] [--json]
  agentplaybooks hermes doctor <guid> [path] [--profile=<bot>] [--hermes-home=<directory>]
                             [--key-env=<VAR>] [--url=<base>] [--hermes-bin=<path>]
                             [--allow-insecure-http] [--check] [--json]
  agentplaybooks hermes sync <bundle-guid> [--url=<base>] [--memory=<guid>]
                             [--managed-dir=<directory>] [--hermes-home=<directory>]
                             [--hermes-bin=<path>] [--env-file=<file>] [--key-env=<VAR>]
                             [--allow-insecure-http] [--apply] [--json]
  agentplaybooks logout [--url=<base>] [--entra]
  agentplaybooks playbooks [--url=<base>] [--json]
  agentplaybooks backups <guid> [--url=<base>] [--json]
  agentplaybooks pull <id|guid> [path] [--snapshot=<id>] [--apply] [--json] [--url=<base>]
  agentplaybooks push [path] [--apply|--yes] [--json] [--url=<base>]
  agentplaybooks push --global [--apply|--yes] [--json] [--include-vendored]
  agentplaybooks export hermes <dir> [path] [--apply] [--json] [--name=<bot>]
                                     [--version=<v>]
  agentplaybooks auth <provider> [path] [--client-id=<id>] [--url=<base>]
      --client-id is only needed when the playbook's MCP server for that
      provider has no client_id configured.
  agentplaybooks secrets login <guid> [--url=<base>]
  agentplaybooks secrets status [path] [--json] [--url=<base>]
  agentplaybooks secrets push <NAME> [--from-env=<VAR>] [--yes] [--url=<base>]
  agentplaybooks secrets run [path] -- <command> [args...]
  agentplaybooks secrets adopt [path] [--global] [--apply] [--rewrite=<files>]
                              [--prefix=<P>] [--json] [--yes]
  agentplaybooks audit export [guid] [--format=jsonl|csv] [--since=ISO] [--until=ISO]
                              [--actor=<id>] [--action=<op>] [--playbook=<guid>] [--url=<base>]
  agentplaybooks audit verify [guid] [--playbook=<guid>] [--json] [--url=<base>]
  agentplaybooks audit purge <guid> [--days=N] [--yes] [--url=<base>]

Commands:
  connection On-demand OAuth/MCP self-check (discovery, initialize, tools, account).
  memory     Install and configure the native Hermes memory provider for a private
             playbook. Plan-only without --apply; credentials are never copied.
  hermes     'hermes setup' previews/restores complete skill trees and connects hosted
             MCP/OpenAPI tools in one selected profile. --tools-only skips restore.
             'hermes doctor' checks this host, profile permissions and credential
             presence; --check performs an MCP handshake and lists tools.
             'hermes sync' applies an organisation's bundle playbook to this
             machine's Hermes: config.hermes becomes Hermes's managed layer
             (point HERMES_MANAGED_DIR at --managed-dir), the bundle's skills a
             pinned skills directory, each bot playbook a profile installed or
             updated by Hermes, and --memory the personal memory of every one
             of those profiles (key from AGENTPLAYBOOKS_MEMORY_API_KEY, kept in
             the managed .env). --env-file adds credentials from a protected
             file; they are kept for later syncs. Bundle and bot playbooks are read anonymously,
             so they must be public or unlisted, unless --key-env names a variable
             holding a key that may read them (sent, never written). With that
             key, the secrets named in config.hermes.secrets are read from the
             bundle's vault into the managed .env. Plan-only without --apply.
  doctor     Audit agent instructions, skills, MCP configuration, secrets, and drift.
  sync       Plan or apply the canonical manifest and missing platform files
             for enabled targets (claude, cursor, codex, copilot, gemini,
             antigravity, hermes, grok), including portable custom agents.
             --target=claude,codex writes only those targets this run, not in
             addition to auto-detected ones, which is what a freshly pulled
             playbook needs.
             --global works across your home-scoped stores (~/.cursor/skills,
             ~/.claude/skills, the Hermes profile) instead of one project. It
             moves skills and custom agents only: a global MCP config holds credentials, so
             copying it between clients would spread them. Skills the clients
             ship with themselves are left out unless --include-vendored.
  plugin     Import or export an Agent Plugins 1.0 package. Core skills and MCP
             stay standard; ai.agentplaybooks adds secret references/bindings,
             never secret values. Plan-only unless --apply is supplied.
  export     Write the playbook this project is linked to as a Hermes Agent
             profile distribution: one playbook, one bot. The directory is
             what 'hermes profile install <dir> --name <bot>' expects, and
             'hermes profile update <bot>' takes later changes without
             touching the bot's sessions or memories.
             config.yaml is deliberately not shipped: 'profile install'
             replaces that file rather than merging it, so it would pin the
             bot's model. Use 'sync --target=hermes --profile <bot>' for the
             MCP servers and the bot's model instead.
  connect    Point an agent tool at one or more hosted playbooks, or use
             --account to manage every playbook the user key can access. The
             key is never written: the
             config carries \${VAR}, which the tool expands at launch \u2014 so set
             the variable before starting it, since a variable added afterwards
             is invisible to a running process and looks like a rejected key.
             The credential goes in X-API-Key by default; a client that reserves
             Authorization for itself would otherwise drop it silently.
  login      Store an AgentPlaybooks user API key (apb_...) for a remote.
             Reads AGENTPLAYBOOKS_API_KEY, or prompts on stdin.
  logout     Remove the stored API key for a remote.
  playbooks  List the playbooks the stored API key can access.
  backups    List immutable central backup revisions by playbook GUID, even
             after the playbook itself was deleted (owner only).
  pull       Restore the latest portable snapshot (or --snapshot=<id>) into
             .agents/ without overwriting conflicts. Legacy playbooks fall
             back to skill/MCP records.
  auth       Run the one-time OAuth consent for a user-scoped connection
             (Gmail, LinkedIn, X, ...) and store the resulting refresh token in
             the playbook vault. Federation renews it from then on. See which
             providers need it: curl <url>/api/connections
  push       Plan or apply uploading skills/MCP for hosted use plus a private,
             versioned portable backup with agents, skill resources, and manifest.
             Secret values are never sent.
             --global uploads this machine's own skills instead of one project's,
             as a workstation playbook. MCP configuration stays local: a
             home-scoped MCP config is where auth headers live.
  audit      Export (JSONL/CSV), verify the per-playbook hash chain, or purge
             rows older than --days. Uses the user API key; a playbook key that
             performs vault operations cannot read the trail.
  secrets    Work with the playbook's encrypted vault. 'status' compares what
             the playbook needs against the vault and this shell, 'push' stores
             one value, and 'run' injects values into one child process.
             'adopt' takes a credential that is already hard-coded in an MCP
             configuration, stores it in the vault, and \u2014 only for the files you
             name with --rewrite \u2014 replaces the literal with a \${VAR} reference.
             Without --rewrite no file is touched, so a configuration that works
             today keeps working.
             Requires a playbook-scoped API key: 'secrets login <guid>'.

Safety:
  doctor is read-only and local-only.
  sync and pull are plan-only unless --apply is explicitly supplied. push shows
  its plan and then asks; pass --yes (or --apply) to skip the question, which is
  what a script wants.
  Conflicting definitions are reported and skipped, never overwritten.
  Secret values are never written to disk, never printed, and never passed as
  command-line arguments. 'secrets push' reads the value from stdin or from a
  named environment variable and requires an explicit confirmation.
`;
function parse(args) {
  const first = typeof args[0] === "string" ? args[0] : "";
  const command = first === "--help" || first === "-h" ? "help" : args[0];
  const flags = /* @__PURE__ */ new Map();
  const positional = [];
  const separator = args.indexOf("--");
  const own = separator === -1 ? args.slice(1) : args.slice(1, separator);
  const rest = separator === -1 ? [] : args.slice(separator + 1);
  const valueFlags = /* @__PURE__ */ new Set(["--profile", "--hermes-home", "--target", "--name", "--key-env", "--key-header", "--url", "--shared", "--team", "--memory", "--managed-dir", "--hermes-bin", "--env-file", "--output", "--version", "--snapshot", "--client-id", "--playbook", "--from-env", "--rewrite", "--prefix", "--format", "--since", "--until", "--actor", "--action", "--operation", "--secret", "--limit", "--days", "--login-hint"]);
  for (let i = 0; i < own.length; i++) {
    const arg = own[i];
    if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      if (equals === -1 && valueFlags.has(arg)) {
        if (!own[i + 1] || own[i + 1].startsWith("--")) throw new Error(`Missing value for ${arg}.`);
        flags.set(arg, own[++i]);
      } else if (equals === -1) flags.set(arg, true);
      else {
        if (valueFlags.has(arg.slice(0, equals)) && !arg.slice(equals + 1)) throw new Error(`Missing value for ${arg.slice(0, equals)}.`);
        flags.set(arg.slice(0, equals), arg.slice(equals + 1));
      }
    } else {
      positional.push(arg);
    }
  }
  return { command, flags, positional, rest };
}
async function confirm(question) {
  if (!process.stdin.isTTY) {
    throw new Error(`${question} Refusing to continue without an interactive confirmation; pass --yes if you mean it.`);
  }
  const rl = readline3.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise((resolve) => rl.question(`${question} Type 'yes' to continue: `, resolve));
    return answer.trim().toLowerCase() === "yes";
  } finally {
    rl.close();
  }
}
async function openBrowser(url) {
  const { spawn: spawn3 } = await import("node:child_process");
  const [command, args] = process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    const child = spawn3(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {
    });
    child.unref();
  } catch {
  }
}
async function requireApiKey(url) {
  const apiKey = await resolveApiKey(url);
  if (!apiKey) {
    throw new Error(`No API key for ${url}. Run 'agentplaybooks login' or set AGENTPLAYBOOKS_API_KEY.`);
  }
  return apiKey;
}
function withoutContent(action) {
  const summary = { ...action };
  delete summary.content;
  return summary;
}
function printRemotePlan(kind, plan) {
  if (plan.actions.length === 0 && plan.conflicts.length === 0 && !(plan.warnings?.length > 0)) {
    console.log(`Nothing to ${kind}; already in sync.`);
  }
  for (const action of plan.actions) {
    console.log(`  ${action.action} ${action.kind} ${action.path ?? action.name}`);
    if (action.kind === "snapshot" && Array.isArray(action.paths)) {
      for (const file of action.paths.slice(0, 20)) console.log(`    ${file}`);
      if (action.paths.length > 20) console.log(`    \u2026 ${action.paths.length - 20} more file(s); use --json for the full path list.`);
    }
  }
  for (const item of plan.conflicts) {
    console.log(`  [conflict] ${item.kind} '${item.name}': ${item.reason}`);
  }
  for (const item of plan.warnings ?? []) {
    console.log(`  [warning] ${item.kind} '${item.name}': ${item.reason}`);
  }
}
function printPushScope(plan, root) {
  if (plan.scope === "global") {
    console.log(`Scope: user \u2014 every skill this machine has, found under ${root}.`);
    console.log("MCP configuration is not uploaded: a home-scoped MCP config is where auth headers live.");
    return;
  }
  console.log(`Scope: project \u2014 ${root}.`);
}
async function confirmPush(plan) {
  const target = plan.remote ? `playbook '${plan.remote.name}'` : "a new remote playbook";
  return confirm(`Upload ${plan.actions.length} item(s) to ${target}?`);
}
var EXPANSION_NOTE = {
  documented: "the client expands ${VAR} here (documented)",
  undocumented: "the client is reported to expand ${VAR} here, but does not document it",
  unsupported: "this configuration format is not rewritten yet",
  unknown: "unknown client \u2014 verify that it expands ${VAR} before rewriting"
};
function printAdoptionPlan(plan, requestedRewrites) {
  for (const item of plan.skipped) {
    console.log(`  [skipped] ${item.source}: ${item.reason}`);
  }
  if (plan.secrets.length === 0) {
    console.log("No hard-coded credential found in the MCP configuration.");
    return;
  }
  console.log(`Found ${plan.secrets.length} value(s) to adopt (values are never shown):`);
  for (const secret of plan.secrets) {
    console.log(`  ${secret.name} (${secret.value.length} characters)`);
    for (const occurrence of secret.occurrences) {
      const rewrite = requestedRewrites.includes(occurrence.source) ? "will rewrite" : "left as it is";
      console.log(`    ${occurrence.source} \u2192 ${occurrence.keyPath.join(".")}`);
      console.log(`      ${rewrite}; ${EXPANSION_NOTE[occurrence.expansion]}`);
    }
  }
}
async function resolveVaultAccess(url, root, flags) {
  const link = await readLink(root);
  const guid = typeof flags.get("--playbook") === "string" ? flags.get("--playbook") : link?.guid;
  if (!guid) {
    throw new Error("This project is not linked to a playbook. Run 'agentplaybooks pull <guid> --apply' first, or pass --playbook=<guid>.");
  }
  const playbookKey = await resolvePlaybookKey(url, guid);
  if (!playbookKey) {
    throw new Error(`No playbook key for ${guid}. Run 'agentplaybooks secrets login ${guid}', or set AGENTPLAYBOOKS_PLAYBOOK_KEY.`);
  }
  const name = guid === link?.guid ? link?.name ?? null : null;
  return { guid, playbookKey, name };
}
function describeTarget({ guid, name }) {
  return name ? `${name} (${guid})` : guid;
}
async function runSecrets(url, flags, positional, rest) {
  const subcommand = positional[0];
  if (subcommand === "login") {
    const guid2 = positional[1];
    if (!guid2) throw new Error("Usage: agentplaybooks secrets login <playbook-guid>");
    const key = process.env.AGENTPLAYBOOKS_PLAYBOOK_KEY || await promptForKey(`Paste a playbook API key for ${guid2} with secrets:read (apb_...): `);
    if (!key.startsWith("apb_")) throw new Error("That does not look like a playbook API key (apb_...).");
    await listVaultSecrets(url, guid2, key);
    await savePlaybookKey(url, guid2, key);
    console.log(`Stored a playbook key for ${guid2}. It is scoped to that playbook only.`);
    return;
  }
  if (subcommand === "push") {
    if (!positional[1]) throw new Error("Usage: agentplaybooks secrets push <NAME> [path] [--from-env=<VAR>]");
    assertSecretName(positional[1]);
  }
  if (subcommand === "run" && rest.length === 0) {
    throw new Error("Usage: agentplaybooks secrets run [path] -- <command> [args...]");
  }
  const root = flags.has("--global") ? os8.homedir() : path20.resolve(subcommand === "push" ? positional[2] ?? process.cwd() : positional[1] ?? process.cwd());
  const needsVault = subcommand !== "adopt" || flags.has("--apply");
  const vault = needsVault ? await resolveVaultAccess(url, root, flags) : { guid: null, playbookKey: null };
  const { guid, playbookKey } = vault;
  if (subcommand === "status") {
    const [manifestSecrets, vaultSecrets] = await Promise.all([
      readManifestSecrets(root),
      listVaultSecrets(url, guid, playbookKey)
    ]);
    const rows = reconcileSecrets(manifestSecrets, vaultSecrets, process.env);
    if (flags.has("--json")) {
      console.log(JSON.stringify(rows, null, 2));
      return;
    }
    if (rows.length === 0) {
      console.log("This playbook declares no secrets and the vault is empty.");
      return;
    }
    console.log(`Secrets for playbook ${guid} (values are never shown):`);
    for (const row of rows) {
      const state = [
        row.inEnvironment ? "set in this shell" : "not set here",
        row.inVault ? row.revealable ? "in vault (revealable)" : "in vault (proxy only)" : "not in vault",
        ...row.vaultOnly ? ["not referenced by the playbook"] : [],
        ...row.required ? [] : ["optional"]
      ].join(", ");
      console.log(`  ${row.name}: ${state}`);
    }
    const missing = rows.filter((row) => row.required && !row.inEnvironment && !row.inVault);
    if (missing.length > 0) {
      console.log("");
      console.log(`Needed but nowhere to be found: ${missing.map((row) => row.name).join(", ")}.`);
      console.log("Store one with: <value source> | agentplaybooks secrets push NAME");
    }
    return;
  }
  if (subcommand === "push") {
    const name = positional[1];
    const fromEnv = typeof flags.get("--from-env") === "string" ? flags.get("--from-env") : null;
    const { value, origin } = await resolveSecretValue({ fromEnv });
    const vaultSecrets = await listVaultSecrets(url, guid, playbookKey);
    const existing = vaultSecrets.find((secret) => secret.name === name);
    console.log(`About to store a secret in the playbook vault at ${url}:`);
    console.log(`  playbook: ${guid}`);
    console.log(`  name:     ${name}`);
    console.log(`  source:   ${origin} (${value.length} characters, not shown)`);
    console.log(`  action:   ${existing ? "rotate the existing secret" : "create a new secret"}`);
    console.log("The value is encrypted server-side and is not written to disk by this command.");
    if (existing?.allow_api_key_reveal) {
      console.log("Note: this secret has reveal enabled, so an API key with secrets:read can read the raw value.");
    }
    if (!flags.has("--yes") && !await confirm("Store it?")) {
      console.log("Nothing was sent.");
      return;
    }
    await createOrRotateSecret(url, guid, playbookKey, { name, value, existing: Boolean(existing) });
    console.log(existing ? `Rotated ${name}.` : `Stored ${name}.`);
    return;
  }
  if (subcommand === "adopt") {
    const inventory = await inventoryForAdoption({ global: flags.has("--global"), root });
    const prefix = typeof flags.get("--prefix") === "string" ? flags.get("--prefix") : "";
    const plan = planAdoption(inventory, { prefix });
    const requestedRewrites = typeof flags.get("--rewrite") === "string" ? flags.get("--rewrite").split(",").map((value) => value.trim()).filter(Boolean) : [];
    if (flags.has("--json")) {
      console.log(JSON.stringify(publicAdoption(plan), null, 2));
    } else {
      printAdoptionPlan(plan, requestedRewrites);
    }
    if (plan.secrets.length === 0) return;
    if (!flags.has("--apply")) {
      if (!flags.has("--json")) {
        console.log("");
        console.log("Nothing has been uploaded and no file has been changed.");
        console.log("Run again with --apply to store the values in the vault, and add");
        console.log("--rewrite=<file> for each file whose literal should become a ${VAR} reference.");
      }
      return;
    }
    const vaultSecrets = await listVaultSecrets(url, guid, playbookKey);
    const stored = new Set(vaultSecrets.map((secret) => secret.name));
    if (!flags.has("--yes") && !await confirm(`Store ${plan.secrets.length} value(s) in the vault of ${guid}?`)) {
      console.log("Nothing was sent.");
      return;
    }
    for (const secret of plan.secrets) {
      assertSecretName(secret.name);
      await createOrRotateSecret(url, guid, playbookKey, {
        name: secret.name,
        value: secret.value,
        existing: stored.has(secret.name)
      });
      console.log(`${stored.has(secret.name) ? "Rotated" : "Stored"} ${secret.name}.`);
    }
    const configBySource = new Map(inventory.mcpConfigs.map((config) => [config.source, config]));
    for (const requested of requestedRewrites) {
      const affected = plan.secrets.flatMap((secret) => secret.occurrences.map((occurrence) => ({ ...occurrence, name: secret.name }))).filter((occurrence) => occurrence.source === requested);
      if (affected.length === 0) {
        console.log(`No adoptable value in '${requested}'; nothing rewritten.`);
        continue;
      }
      if (affected.some((occurrence) => occurrence.expansion === "unsupported")) {
        console.log(`Refusing to rewrite ${requested}: this client's configuration format is not rewritten yet.`);
        continue;
      }
      const config = configBySource.get(requested);
      const content = rewriteConfig(
        await readConfigForRewrite(config.absolutePath),
        affected[0].format,
        affected,
        affected.map((occurrence) => occurrence.name)
      );
      if (content === null) {
        console.log(`Could not rewrite ${requested} safely; left unchanged.`);
        continue;
      }
      await applyRewrite(config.absolutePath, content);
      console.log(`Rewrote ${requested} to reference ${affected.map((item) => `\${${item.name}}`).join(", ")}.`);
    }
    console.log("");
    console.log("The values are in the vault. Rotate them: they were on disk in plain text, so");
    console.log("they may also be in git history, shell history, and editor backups.");
    if (requestedRewrites.length > 0) {
      console.log("Provide them at runtime without writing them anywhere:");
      console.log("  apb secrets run -- <your client>");
    }
    return;
  }
  if (subcommand === "run") {
    const manifestSecrets = await readManifestSecrets(root);
    const names = manifestSecrets.map((secret) => secret.name);
    if (names.length === 0) {
      console.log("The playbook declares no secrets; running the command unchanged.");
    }
    const { injected, skipped } = await buildRunEnvironment(url, guid, playbookKey, names);
    const injectedNames = Object.keys(injected);
    if (injectedNames.length > 0) {
      console.log(`Injecting into the child process only: ${injectedNames.join(", ")}`);
    }
    for (const item of skipped) {
      console.log(`  skipped ${item.name}: ${item.reason}`);
    }
    const [command, ...commandArgs] = rest;
    const result = await runWithEnvironment(command, commandArgs, injected);
    if (result.signal) throw new Error(`${command} was terminated by ${result.signal}.`);
    process.exitCode = result.code;
    return;
  }
  throw new Error("Usage: agentplaybooks secrets <login|status|push|run|adopt> ...");
}
async function runAudit(url, flags, positional) {
  const subcommand = positional[0];
  if (!subcommand || !["export", "verify", "purge"].includes(subcommand)) {
    throw new Error("Usage: agentplaybooks audit <export|verify|purge> [guid] ...");
  }
  const apiKey = await requireUserKey(url);
  const guid = resolveAuditGuids(positional, flags);
  if (subcommand === "export") {
    const format = validateExportFormat(typeof flags.get("--format") === "string" ? flags.get("--format") : "jsonl");
    const query = { ...auditQueryFromFlags(flags), format };
    const guids = await collectExportGuids(url, apiKey, guid);
    if (guids.length === 0) throw new Error("No playbook GUID given, and the key cannot audit any playbook.");
    const chunks = [];
    for (const id of guids) {
      chunks.push(await fetchAuditExport(url, apiKey, id, query));
    }
    if (format === "csv" && chunks.length > 1) {
      const lines = chunks.flatMap((chunk, index) => {
        const parts = chunk.replace(/\n$/, "").split("\n");
        return index === 0 ? parts : parts.slice(1);
      });
      process.stdout.write(`${lines.join("\n")}
`);
      return;
    }
    process.stdout.write(chunks.join(""));
    return;
  }
  if (subcommand === "verify") {
    const guids = guid ? [guid] : await collectExportGuids(url, apiKey, null);
    if (guids.length === 0) throw new Error("Pass a playbook GUID to verify.");
    let broken = false;
    const reports = [];
    for (const id of guids) {
      const report = await fetchAuditVerify(url, apiKey, id);
      reports.push({ guid: id, ...report });
      if (!report.ok) broken = true;
      if (!flags.has("--json")) {
        if (report.ok) console.log(`${id}: ok (${report.checked} entries)`);
        else {
          const link = report.first_broken_link || report.broken;
          console.log(`${id}: BROKEN at ${link?.id ?? "unknown"} (${link?.reason}: expected ${link?.expected}, got ${link?.actual})`);
        }
      }
    }
    if (flags.has("--json")) console.log(JSON.stringify(guid ? reports[0] : reports, null, 2));
    if (broken) process.exitCode = 1;
    return;
  }
  if (!guid) throw new Error("Usage: agentplaybooks audit purge <guid> [--days=N] [--yes]");
  const days = typeof flags.get("--days") === "string" ? Number(flags.get("--days")) : void 0;
  if (!flags.has("--yes")) {
    throw new Error("Refusing to purge audit logs without --yes.");
  }
  const result = await fetchAuditPurge(url, apiKey, guid, Number.isFinite(days) ? days : void 0);
  if (flags.has("--json")) console.log(JSON.stringify(result, null, 2));
  else console.log(`Purged ${result.purged ?? 0} audit log(s) for ${guid}.`);
}
async function run(args) {
  const { command, flags, positional, rest } = parse(args);
  if (command === "--version") {
    console.log(JSON.parse(await readFile17(new URL("../package.json", import.meta.url), "utf8")).version);
    return;
  }
  if (!command || flags.has("--help") || command === "help") {
    console.log(HELP);
    return;
  }
  if (command === "mcp" && positional[0] === "stdio") {
    for (const flag of flags.keys()) if (!["--url", "--key-env", "--key-header", "--allow-insecure-http", "--entra"].includes(flag)) throw new Error(`Unknown option ${flag} for mcp stdio.`);
    if (flags.has("--entra") && (flags.has("--key-env") || flags.has("--key-header"))) throw new Error("--entra replaces --key-env and --key-header.");
    const entraBase = flags.has("--entra") ? new URL(String(flags.get("--url"))).origin : null;
    await runMcpStdio({
      url: flags.get("--url"),
      keyEnvVar: flags.get("--key-env"),
      keyHeader: flags.get("--key-header"),
      allowInsecureHttp: flags.has("--allow-insecure-http"),
      credential: entraBase ? async () => `Bearer ${await entraAccessToken(entraBase)}` : void 0
    });
    return;
  }
  const common = ["--json", "--apply", "--url", "--profile", "--hermes-home"];
  const allowed = command === "connect" ? [...common, "--account", "--target", "--name", "--key-env", "--key-header"] : command === "memory" ? [...common, "--target", "--shared", "--team", "--allow-insecure-http"] : command === "sync" ? [...common.filter((x) => x !== "--url"), "--global", "--target", "--include-vendored"] : command === "hermes" && ["setup", "doctor"].includes(positional[0]) ? [...common, "--tools-only", "--key-env", "--hermes-bin", "--allow-insecure-http", "--check"] : null;
  if (allowed) {
    for (const flag of flags.keys()) if (!allowed.includes(flag)) throw new Error(`Unknown option ${flag} for ${command}.`);
  }
  if (command === "sync" && (flags.has("--profile") || flags.has("--hermes-home")) && !String(flags.get("--target") ?? "").split(",").includes("hermes")) {
    throw new Error("--profile and --hermes-home require --target=hermes.");
  }
  if (command === "hermes" && ["setup", "doctor"].includes(positional[0])) {
    if (!positional[1]) throw new Error("Pass the playbook GUID.");
    if (positional[0] === "doctor" && (flags.has("--apply") || flags.has("--tools-only"))) throw new Error("hermes doctor is read-only; use hermes setup to apply changes.");
    const option = (name) => typeof flags.get(name) === "string" ? flags.get(name) : void 0;
    const options = {
      playbook: positional[1],
      profile: option("--profile"),
      hermesHome: option("--hermes-home"),
      url: option("--url"),
      keyEnvVar: option("--key-env"),
      hermesBin: option("--hermes-bin"),
      toolsOnly: flags.has("--tools-only"),
      allowInsecureHttp: flags.has("--allow-insecure-http")
    };
    const root = path20.resolve(positional[2] ?? process.cwd());
    let plan, result, diagnostics, connection;
    if (positional[0] === "doctor") {
      const connect = await planConnect(root, { ...options, targets: ["hermes"] });
      diagnostics = await inspectHermes(root, options);
      if (flags.has("--check")) connection = await checkHermesTools(connect.entries[0].url, options);
      if (!diagnostics.nodeSupported || !diagnostics.hermesInstalled || !diagnostics.profileWritable || connect.conflicts.length) process.exitCode = 2;
      diagnostics.conflicts = connect.conflicts;
    } else {
      plan = await planHermesSetup(root, options);
      if (!flags.has("--json")) printHermesSetup(plan);
      if (flags.has("--apply")) result = await applyHermesSetup(plan);
      if ((flags.has("--check") || flags.has("--apply")) && !plan.conflicts.length) connection = await checkHermesTools(plan.entries[0].url, options);
      if (plan.conflicts.length) process.exitCode = 2;
    }
    if (connection && !connection.ok) process.exitCode = 2;
    const output = { ...plan ? { plan: publicHermesSetup(plan) } : { diagnostics }, ...result ? { result } : {}, ...connection ? { connection } : {} };
    if (flags.has("--json")) console.log(JSON.stringify(output, null, 2));
    else {
      if (diagnostics) console.log(JSON.stringify(diagnostics, null, 2));
      if (result) console.log(`Wrote ${result.written.length} files. Restart the selected gateway/profile to load the connection.`);
      if (connection) console.log(`MCP check: ${connection.status}${connection.ok ? ` (${connection.toolCount} tools on first page)` : "; check the key environment and service access"}.`);
    }
    return;
  }
  if (command === "hermes") {
    if (positional[0] !== "sync" || !positional[1]) {
      throw new Error("Usage: apb hermes sync <bundle-guid> [--memory=<guid>] [--apply]");
    }
    const option = (name) => typeof flags.get(name) === "string" ? flags.get(name) : void 0;
    const plan = await planHermesSync({
      bundle: positional[1],
      url: option("--url"),
      memory: option("--memory"),
      managedDir: option("--managed-dir"),
      hermesHome: option("--hermes-home"),
      hermesBin: option("--hermes-bin"),
      envFile: option("--env-file"),
      keyEnv: option("--key-env"),
      allowInsecureHttp: flags.has("--allow-insecure-http")
    });
    if (flags.has("--json") && !flags.has("--apply")) console.log(JSON.stringify(publicSyncPlan(plan), null, 2));
    else if (!flags.has("--json")) printHermesSyncPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyHermesSync(plan);
      if (flags.has("--json")) console.log(JSON.stringify({ plan: publicSyncPlan(plan), result }, null, 2));
      else {
        for (const entry of [...result.written, ...result.installed]) console.log(`Done: ${entry}`);
        for (const entry of result.plugins ?? []) console.log(`Plugin installed: ${entry}`);
        if (result.memory.length) console.log(`Personal memory configured for: ${result.memory.join(", ")}`);
        for (const failure of result.failures) console.log(`Failed: ${failure}`);
      }
      if (result.failures.length) process.exitCode = 2;
    }
    return;
  }
  if (command === "memory") {
    if (positional[0] !== "setup" || flags.get("--target") !== "hermes") {
      throw new Error("Usage: apb memory setup <guid> --target=hermes [--apply]");
    }
    const option = (name) => typeof flags.get(name) === "string" ? flags.get(name) : void 0;
    const plan = await planHermesMemory({
      playbook: positional[1],
      hermesHome: option("--hermes-home"),
      profile: option("--profile"),
      sharedPlaybooks: option("--shared"),
      teamPlaybooks: option("--team"),
      url: option("--url"),
      allowInsecureHttp: flags.has("--allow-insecure-http")
    });
    if (flags.has("--json")) console.log(JSON.stringify({ ...plan, fileActions: plan.fileActions.map(withoutContent) }, null, 2));
    else printHermesMemoryPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyHermesMemory(plan);
      if (!flags.has("--json")) for (const written of result.written) console.log(`Wrote: ${written}`);
    }
    if (plan.conflicts.length) process.exitCode = 2;
    return;
  }
  if (command === "doctor") {
    const target = flags.get("--target");
    if (target && target !== "ros2") throw new Error("Doctor's optional --target currently supports ros2 only.");
    if (target && flags.has("--global")) throw new Error("ROS 2 Doctor requires a project directory, not --global.");
    const report = flags.has("--global") ? await runGlobalDoctor({ includeVendored: flags.has("--include-vendored") }) : await runDoctor(path20.resolve(positional[0] ?? process.cwd()), { robotics: target === "ros2" });
    if (flags.has("--json")) console.log(JSON.stringify(publicReport(report), null, 2));
    else printDoctor(report);
    if (flags.has("--strict") && report.findings.some((item) => item.severity === "critical" || item.severity === "high")) {
      process.exitCode = 2;
    }
    return;
  }
  if (command === "sync") {
    const requestedTargets = typeof flags.get("--target") === "string" ? flags.get("--target").split(",").map((value) => value.trim()).filter(Boolean) : [];
    const options = {
      targets: requestedTargets,
      env: typeof flags.get("--hermes-home") === "string" ? { ...process.env, HERMES_HOME: flags.get("--hermes-home") } : process.env,
      includeVendored: flags.has("--include-vendored"),
      // `--profile <name>` writes into a Hermes bot or group profile instead of
      // the main one. Ignored by every other target, which has no such concept.
      hermesProfileName: typeof flags.get("--profile") === "string" ? flags.get("--profile") : ""
    };
    const plan = flags.has("--global") ? await planGlobalSync(options) : await planSync(path20.resolve(positional[0] ?? process.cwd()), options);
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        action: plan.action,
        changed: plan.changed,
        manifestPath: plan.manifestPath,
        manifest: plan.manifest,
        fileActions: plan.fileActions.map(withoutContent),
        conflicts: plan.conflicts,
        suggestedTargets: plan.suggestedTargets
      }, null, 2));
    } else {
      printSyncPlan(plan);
    }
    if (flags.has("--apply")) {
      const result = await applySync(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "Applied sync plan." : "No changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        if (result.backupPath) console.log(`Backup: ${result.backupPath}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    return;
  }
  if (command === "plugin") {
    const subcommand = positional[0];
    let plan;
    if (subcommand === "export") {
      const root = path20.resolve(positional[1] ?? process.cwd());
      const output = typeof flags.get("--output") === "string" ? path20.resolve(flags.get("--output")) : void 0;
      plan = await planPluginExport(root, { output });
    } else if (subcommand === "import") {
      if (!positional[1]) throw new Error("Usage: agentplaybooks plugin import <plugin-directory> [path] [--apply]");
      plan = await planPluginImport(path20.resolve(positional[1]), path20.resolve(positional[2] ?? process.cwd()));
    } else {
      throw new Error("Usage: agentplaybooks plugin <export|import> ...");
    }
    if (flags.has("--json")) console.log(JSON.stringify(publicPluginPlan(plan), null, 2));
    else printPluginPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyPluginPlan(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "Applied Agent Plugins plan." : "No changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    if (plan.conflicts.length > 0) process.exitCode = 2;
    return;
  }
  if (command === "connect") {
    const requestedTargets = typeof flags.get("--target") === "string" ? flags.get("--target").split(",").map((value) => value.trim()).filter(Boolean) : [];
    const account = flags.has("--account");
    const requestedPlaybooks = account ? [] : positional[0]?.split(",") ?? [];
    const plan = await planConnect(path20.resolve(positional[account ? 0 : 1] ?? process.cwd()), {
      account,
      profile: typeof flags.get("--profile") === "string" ? flags.get("--profile") : void 0,
      hermesHome: typeof flags.get("--hermes-home") === "string" ? flags.get("--hermes-home") : void 0,
      playbooks: requestedPlaybooks,
      targets: requestedTargets,
      name: typeof flags.get("--name") === "string" ? flags.get("--name") : void 0,
      keyEnvVar: typeof flags.get("--key-env") === "string" ? flags.get("--key-env") : void 0,
      keyHeader: typeof flags.get("--key-header") === "string" ? flags.get("--key-header") : void 0,
      url: typeof flags.get("--url") === "string" ? flags.get("--url") : void 0
    });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        changed: plan.changed,
        scope: plan.scope,
        entries: plan.entries,
        url: plan.url,
        entryName: plan.entryName,
        keyEnvVar: plan.keyEnvVar,
        keyHeader: plan.keyHeader,
        keyPresentInEnvironment: plan.keyPresentInEnvironment,
        fileActions: plan.fileActions.map(withoutContent),
        conflicts: plan.conflicts
      }, null, 2));
    } else {
      printConnectPlan(plan);
    }
    if (flags.has("--apply")) {
      const result = await applyConnect(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "\nApplied." : "\nNo changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    return;
  }
  const url = resolveBaseUrl(typeof flags.get("--url") === "string" ? flags.get("--url") : void 0);
  if (command === "connection") {
    if (positional[0] !== "check") throw new Error("Usage: apb connection check [--url=<base>] [--key-env=<VAR>] [--anonymous] [--json]");
    const keyEnv = flags.get("--key-env");
    if (keyEnv && (typeof keyEnv !== "string" || !/^[A-Z_][A-Z0-9_]*$/.test(keyEnv))) throw new Error("Invalid key environment variable name.");
    const apiKey = flags.has("--anonymous") ? void 0 : keyEnv ? process.env[keyEnv] : await resolveApiKey(url);
    if (keyEnv && !apiKey && !flags.has("--anonymous")) throw new Error(`No credential available in ${keyEnv}.`);
    const report = await checkConnection(url, { apiKey });
    if (flags.has("--json")) console.log(JSON.stringify(report, null, 2));
    else printConnection(report);
    if (!report.ok) process.exitCode = 2;
    return;
  }
  if (command === "audit") {
    await runAudit(url, flags, positional);
    return;
  }
  if (command === "secrets") {
    await runSecrets(url, flags, positional, rest);
    return;
  }
  if (command === "login" && flags.has("--entra")) {
    const saved = await loginWithEntra(url, {
      openBrowser,
      log: (line) => console.error(line),
      loginHint: typeof flags.get("--login-hint") === "string" ? flags.get("--login-hint") : void 0
    });
    console.log(`Signed in to ${url} as ${saved.user?.email || saved.user?.id} with Microsoft Entra ID.`);
    return;
  }
  if (command === "token" || command === "whoami") {
    if (!flags.has("--entra")) throw new Error(`Usage: agentplaybooks ${command} --entra [--url=<base>]`);
    if (command === "whoami") {
      const status = await entraStatus(url);
      if (flags.has("--json")) console.log(JSON.stringify(status, null, 2));
      else console.log(status.signedIn ? `${status.user?.email || status.user?.id} (Microsoft Entra ID, ${url})` : `Not signed in to ${url} with Microsoft Entra ID.`);
      if (!status.signedIn) process.exitCode = 1;
      return;
    }
    const session = await entraSession(url);
    if (flags.has("--json")) console.log(JSON.stringify(session));
    else process.stdout.write(session.access_token);
    return;
  }
  if (command === "login") {
    const apiKey = process.env.AGENTPLAYBOOKS_API_KEY || await promptForKey(`Paste your ${url} user API key (apb_...): `);
    if (!apiKey.startsWith("apb_")) throw new Error("That does not look like an AgentPlaybooks user API key (apb_...).");
    await verifyApiKey(url, apiKey);
    await saveApiKey(url, apiKey);
    console.log(`Stored API key for ${url}.`);
    return;
  }
  if (command === "logout" && flags.has("--entra")) {
    const removed = await logoutEntra(url);
    console.log(removed ? `Removed the Microsoft Entra ID sign-in for ${url}.` : `No Microsoft Entra ID sign-in stored for ${url}.`);
    return;
  }
  if (command === "logout") {
    const removed = await removeApiKey(url);
    console.log(removed ? `Removed API key for ${url}.` : `No stored API key for ${url}.`);
    if (process.env.AGENTPLAYBOOKS_API_KEY) console.log("AGENTPLAYBOOKS_API_KEY is still set in this process and overrides stored credentials. Unset it before signing in as another user. Host-managed plugin OAuth connections must be disconnected in that host's settings.");
    return;
  }
  if (command === "playbooks") {
    const apiKey = await requireApiKey(url);
    const playbooks = await listPlaybooks(url, apiKey);
    if (flags.has("--json")) {
      console.log(JSON.stringify(playbooks.map((p) => ({ id: p.id, guid: p.guid, name: p.name, visibility: p.visibility, skill_count: p.skill_count })), null, 2));
      return;
    }
    if (playbooks.length === 0) {
      console.log("No accessible playbooks.");
      return;
    }
    for (const playbook of playbooks) {
      console.log(`${playbook.guid}  ${playbook.name} (${playbook.visibility}, ${playbook.skill_count ?? 0} skill(s))`);
    }
    return;
  }
  if (command === "backups") {
    const guid = positional[0];
    if (!guid) throw new Error("Usage: agentplaybooks backups <guid> [--json]");
    const apiKey = await requireApiKey(url);
    const backups = await listBackups(url, apiKey, guid);
    if (flags.has("--json")) console.log(JSON.stringify(backups, null, 2));
    else if (backups.length === 0) console.log(`No central backups for '${guid}'.`);
    else for (const backup of backups) console.log(`${backup.id}  ${backup.created_at}  ${backup.file_count} files  ${backup.size_bytes} bytes`);
    return;
  }
  if (command === "export") {
    const kind = positional[0];
    if (kind !== "hermes") throw new Error("Usage: agentplaybooks export hermes <dir> [path]");
    const destination = positional[1];
    if (!destination) throw new Error("Usage: agentplaybooks export hermes <dir> [path]");
    const root = path20.resolve(positional[2] ?? process.cwd());
    const plan = await planHermesExport(root, path20.resolve(destination), {
      name: typeof flags.get("--name") === "string" ? flags.get("--name") : void 0,
      version: typeof flags.get("--version") === "string" ? flags.get("--version") : void 0
    });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        destination: plan.destination,
        profileName: plan.profileName,
        playbook: plan.playbook,
        skills: plan.skills,
        files: plan.files.map(({ path: filePath }) => filePath)
      }, null, 2));
    } else {
      printHermesExportPlan(plan);
    }
    if (flags.has("--apply")) {
      const result = await applyHermesExport(plan);
      if (!flags.has("--json")) {
        console.log(`Wrote ${result.written.length} file(s) to ${plan.destination}.`);
        console.log("");
        console.log("Install it as a bot:");
        console.log(hermesInstallHint(plan));
      }
    } else if (!flags.has("--json")) {
      console.log(`No files have been written. Run again with --apply to write these to ${plan.destination}.`);
    }
    return;
  }
  if (command === "pull") {
    const ref = positional[0];
    if (!ref) throw new Error("Usage: agentplaybooks pull <id|guid> [path]");
    const root = path20.resolve(positional[1] ?? process.cwd());
    const apiKey = await requireApiKey(url);
    const snapshotId = typeof flags.get("--snapshot") === "string" ? flags.get("--snapshot") : void 0;
    const plan = await planPull(root, ref, { url, apiKey, snapshotId });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        playbook: plan.playbook,
        snapshot: plan.snapshot ?? null,
        actions: plan.actions.map(withoutContent),
        conflicts: plan.conflicts
      }, null, 2));
    } else {
      console.log(`Pull plan for '${plan.playbook.name}' (${plan.playbook.guid}):`);
      printRemotePlan("pull", plan);
    }
    if (flags.has("--apply")) {
      const result = await applyPull(root, plan);
      if (!flags.has("--json")) {
        for (const written of result.written) console.log(`Wrote: ${written}`);
        console.log(`Linked ${root} to playbook ${plan.playbook.guid}.`);
      }
    } else if (!flags.has("--json")) {
      console.log("No files have been changed. Run again with --apply to write these changes.");
    }
    return;
  }
  if (command === "push") {
    const global = flags.has("--global");
    const root = global ? os8.homedir() : path20.resolve(positional[0] ?? process.cwd());
    const apiKey = await requireApiKey(url);
    const plan = global ? await planGlobalPush({ url, apiKey, includeVendored: flags.has("--include-vendored") }) : await planPush(root, { url, apiKey });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        scope: plan.scope,
        remote: plan.remote,
        actions: plan.actions,
        conflicts: plan.conflicts,
        warnings: plan.warnings
      }, null, 2));
    } else {
      printPushScope(plan, root);
      console.log(plan.remote ? `Push plan for linked playbook '${plan.remote.name}' (${plan.remote.guid}):` : "Push plan (a new remote playbook will be created):");
      printRemotePlan("push", plan);
      console.log("Remote skills that no longer exist locally are left untouched.");
    }
    const decision = decidePush({
      apply: flags.has("--apply"),
      yes: flags.has("--yes"),
      json: flags.has("--json"),
      interactive: Boolean(process.stdin.isTTY),
      actionCount: plan.actions.length
    });
    let go = decision.upload;
    if (decision.reason === "ask") {
      go = await confirmPush(plan);
    } else if (!go && !flags.has("--json")) {
      console.log(decision.reason === "nothing-to-do" ? "Nothing to upload." : `Nothing has been uploaded. Pass --yes to push ${plan.actions.length} item(s).`);
    }
    if (!go) {
      if (decision.reason === "ask" && !flags.has("--json")) {
        console.log("Nothing has been uploaded.");
      }
      return;
    }
    const result = await applyPush(root, plan, { apiKey });
    if (!flags.has("--json")) {
      console.log(`Pushed to playbook '${result.name}' (${result.guid}).`);
    }
    return;
  }
  if (command === "auth") {
    const provider = positional[0];
    if (!provider) throw new Error("Usage: agentplaybooks auth <provider> [path]");
    const root = path20.resolve(positional[1] ?? process.cwd());
    const template = await fetchTemplate(url, provider);
    const plan = planConsent(template);
    const vault = await resolveVaultAccess(url, root, flags);
    const { guid, playbookKey } = vault;
    console.log(`Connecting ${template.name} to ${describeTarget(vault)}.`);
    const state = await fetchConnectionState(url, guid, playbookKey, plan.templateId);
    const blocked = checkPrerequisites(state);
    if (blocked) throw new Error(blocked);
    const chosen = chooseClientId({
      flagValue: typeof flags.get("--client-id") === "string" ? flags.get("--client-id") : null,
      envValue: process.env.AGENTPLAYBOOKS_OAUTH_CLIENT_ID,
      configured: state.client_id
    });
    const clientId = chosen.clientId || await promptForLine(`Client ID for your ${template.name} OAuth app: `);
    if (!clientId) throw new Error("A client ID is required.");
    if (chosen.source === "playbook") {
      console.log(`Using the client ID configured on this playbook's ${template.name} server.`);
    }
    if (state.client_secret_secret) {
      console.log(`${state.client_secret_secret} will be read from the vault of ${guid}; it is not needed here.`);
    }
    if (state.refresh_secret_present) {
      console.log(`${state.refresh_secret} already exists and will be replaced.`);
    }
    const result = await completeConsentViaServer(plan, {
      url,
      guid,
      playbookKey,
      clientId,
      openBrowser,
      log: (line) => console.log(line)
    });
    console.log(result.rotated ? `Rotated ${result.stored} in the vault of ${guid}.` : `Stored ${result.stored} in the vault of ${guid}.`);
    console.log("The refresh token was exchanged server-side and never reached this machine.");
    return;
  }
  throw new Error(`Unknown command '${command}'.

${HELP}`);
}
export {
  run
};
