/* Dit Bidirectional Playground (zero-dependency browser engine + Node testable) */
(function (root) {
  "use strict";

  var PRESETS = {
    hello: {
      label: "Hello World",
      dt: '# Hello World\nf0 >v@i P"Hello, Dit!\\n"',
      human: 'fn main() -> () /* @i */ {\n  print("Hello, Dit!\\n")\n}'
    },
    loop: {
      label: "Sum Loop (1..5)",
      dt: '# Sum 1..5 -> 15\nf0 >v@i S L0 #1 S L1 #0 S W < 0 #6 S L1 + 1 0 L0 + 0 #1 p 1',
      human: 'fn main() -> () /* @i */ {\n  let s0 = 1;\n  let s1 = 0;\n  while s0 < 6 {\n    let s1 = s1 + s0;\n    let s0 = s0 + 1\n  };\n  println(s1)\n}'
    },
    max: {
      label: "Max Function",
      dt: '# max(a, b) called from main\nf1 ii>i ~ > 0 1 0 1\nf0 >v@i p c1 #14 #42',
      human: 'fn f1(s0: i32, s1: i32) -> i32 {\n  if s0 > s1 { s0 } else { s1 }\n}\nfn main() -> () /* @i */ {\n  println(f1(14, 42))\n}'
    },
    recurse: {
      label: "Recursive Sum",
      dt: '# Tail-recursive sum_to(10, 0) -> 55\nf1 ii>i ~ = 0 #0 1 c1 - 0 #1 + 1 0\nf0 >v@i p c1 #10 #0',
      human: 'fn f1(s0: i32, s1: i32) -> i32 {\n  if s0 == 0 { s1 } else { f1(s0 - 1, s1 + s0) }\n}\nfn main() -> () /* @i */ {\n  println(f1(10, 0))\n}'
    },
    array: {
      label: "Heap Array Sum",
      dt: '# Allocate 4 slots, store 42 & 58, print 100\nf0 >v@i S L0 H#4 S [ 0 #42 S [ + 0 #1 #58 p + ]0 ]+ 0 #1',
      human: 'fn main() -> () /* @i */ {\n  let s0 = alloc(4);\n  set(s0, 42);\n  set(s0 + 1, 58);\n  println(get(s0) + get(s0 + 1))\n}'
    }
  };

  function tokenizeDtBody(str) {
    var i = 0;
    var n = str.length;
    var toks = [];
    while (i < n) {
      var ch = str[i];
      if (ch === " " || ch === "\t" || ch === "\r") { i++; continue; }
      if (ch === '"') {
        var s = "";
        i++;
        while (i < n && str[i] !== '"') {
          if (str[i] === "\\" && i + 1 < n) {
            i++;
            s += str[i] === "n" ? "\n" : str[i] === "t" ? "\t" : str[i];
          } else {
            s += str[i];
          }
          i++;
        }
        i++;
        toks.push({ t: "str", v: s });
        continue;
      }
      if (ch === "#") {
        i++;
        var num = "";
        if (str[i] === "-") { num += "-"; i++; }
        while (i < n && str[i] >= "0" && str[i] <= "9") { num += str[i]; i++; }
        toks.push({ t: "num", v: parseInt(num || "0", 10) });
        continue;
      }
      if (ch === "L" || ch === "c" || ch === "M") {
        var op = ch;
        i++;
        var digits = "";
        while (i < n && str[i] >= "0" && str[i] <= "9") { digits += str[i]; i++; }
        toks.push({ t: op, v: parseInt(digits || "0", 10) });
        continue;
      }
      if (ch >= "0" && ch <= "7") {
        toks.push({ t: "slot", v: parseInt(ch, 10) });
        i++;
        continue;
      }
      if ("+-*/=!<>".indexOf(ch) !== -1) {
        toks.push({ t: "op", v: ch });
        i++;
        continue;
      }
      if ("SW~PpH[]k".indexOf(ch) !== -1) {
        toks.push({ t: ch, v: ch });
        i++;
        continue;
      }
      throw new Error("Unsupported token in browser simulator: '" + ch + "'");
    }
    return toks;
  }

  function parseDtProgram(src) {
    var fns = {};
    var order = [];
    var effects = [];
    var lines = src.split(/\r?\n/);
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li].trim();
      if (!line || line[0] === "#") continue;
      var m = line.match(/^f(\d+)\s+([ibv]*)>([ibv])(?:@([a-zA-Z]+))?\s+([\s\S]+)$/);
      if (!m) {
        throw new Error("Line " + (li + 1) + ": expected f<id> <params>><ret>[@eff] <body>");
      }
      var id = parseInt(m[1], 10);
      var params = m[2] || "";
      var ret = m[3];
      var eff = m[4] || "";
      for (var ei = 0; ei < eff.length; ei++) {
        if (effects.indexOf(eff[ei]) === -1) effects.push(eff[ei]);
      }
      var toks = tokenizeDtBody(m[5]);
      var pos = { i: 0 };

      function parseExpr() {
        if (pos.i >= toks.length) throw new Error("f" + id + ": unexpected end of expression");
        var tok = toks[pos.i++];
        if (tok.t === "num") return { k: "num", v: tok.v };
        if (tok.t === "slot") return { k: "slot", v: tok.v };
        if (tok.t === "M") return { k: "slot", v: tok.v };
        if (tok.t === "P") {
          var s = toks[pos.i++];
          if (!s || s.t !== "str") throw new Error("f" + id + ": P expects a string literal");
          return { k: "P", v: s.v };
        }
        if (tok.t === "p") return { k: "p", a: parseExpr() };
        if (tok.t === "H") return { k: "H", a: parseExpr() };
        if (tok.t === "]") return { k: "]", a: parseExpr() };
        if (tok.t === "[") return { k: "[", a: parseExpr(), b: parseExpr() };
        if (tok.t === "k") return { k: "k", a: parseExpr() };
        if (tok.t === "L") return { k: "L", s: tok.v, a: parseExpr() };
        if (tok.t === "S") return { k: "S", a: parseExpr(), b: parseExpr() };
        if (tok.t === "W") return { k: "W", c: parseExpr(), b: parseExpr() };
        if (tok.t === "~") return { k: "~", c: parseExpr(), t: parseExpr(), e: parseExpr() };
        if (tok.t === "op") return { k: "op", op: tok.v, a: parseExpr(), b: parseExpr() };
        if (tok.t === "c") {
          var target = fns[tok.v];
          var arity = target ? target.params.length : 0;
          if (!target) {
            // Look ahead in source to find arity of f<id> if declared later
            var re = new RegExp("^f" + tok.v + "\\s+([ibv]*)>", "m");
            var fm = src.match(re);
            if (!fm) throw new Error("Unknown function call c" + tok.v);
            arity = fm[1].length;
          }
          var args = [];
          for (var ai = 0; ai < arity; ai++) args.push(parseExpr());
          return { k: "c", id: tok.v, args: args };
        }
        throw new Error("Unexpected token: " + tok.t);
      }

      var body = parseExpr();
      fns[id] = { id: id, params: params, ret: ret, eff: eff, body: body };
      order.push(id);
    }
    return { fns: fns, order: order, effects: effects.sort() };
  }

  function typeToHuman(ch) {
    if (ch === "i") return "i32";
    if (ch === "b") return "bool";
    return "()";
  }

  function opToHuman(op) {
    if (op === "=") return "==";
    if (op === "!") return "!=";
    return op;
  }

  function escapeStr(s) {
    return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/"/g, '\\"');
  }

  function astToHuman(node, indent) {
    var pad = "  ".repeat(indent || 0);
    if (node.k === "num") return String(node.v);
    if (node.k === "slot") return "s" + node.v;
    if (node.k === "P") return 'print("' + escapeStr(node.v) + '")';
    if (node.k === "p") return "println(" + astToHuman(node.a, indent) + ")";
    if (node.k === "H") return "alloc(" + astToHuman(node.a, indent) + ")";
    if (node.k === "]") return "get(" + astToHuman(node.a, indent) + ")";
    if (node.k === "[") return "set(" + astToHuman(node.a, indent) + ", " + astToHuman(node.b, indent) + ")";
    if (node.k === "k") return "scope { " + astToHuman(node.a, indent) + " }";
    if (node.k === "L") return "let s" + node.s + " = " + astToHuman(node.a, indent);
    if (node.k === "op") return astToHuman(node.a, indent) + " " + opToHuman(node.op) + " " + astToHuman(node.b, indent);
    if (node.k === "c") return "f" + node.id + "(" + node.args.map(function (x) { return astToHuman(x, indent); }).join(", ") + ")";
    if (node.k === "S") {
      return astToHuman(node.a, indent) + ";\n" + pad + astToHuman(node.b, indent);
    }
    if (node.k === "W") {
      return "while " + astToHuman(node.c, indent) + " {\n" + pad + "  " + astToHuman(node.b, indent + 1) + "\n" + pad + "}";
    }
    if (node.k === "~") {
      return "if " + astToHuman(node.c, indent) + " { " + astToHuman(node.t, indent) + " } else { " + astToHuman(node.e, indent) + " }";
    }
    return "";
  }

  function ditToHuman(src) {
    var prog = parseDtProgram(src);
    if (!prog.order.length) throw new Error("No function definitions found");
    return prog.order.map(function (id) {
      var fn = prog.fns[id];
      var name = id === 0 ? "main" : "f" + id;
      var ps = [];
      for (var i = 0; i < fn.params.length; i++) {
        ps.push("s" + i + ": " + typeToHuman(fn.params[i]));
      }
      var eff = fn.eff ? " /* @" + fn.eff + " */" : "";
      return "fn " + name + "(" + ps.join(", ") + ") -> " + typeToHuman(fn.ret) + eff + " {\n  " + astToHuman(fn.body, 1) + "\n}";
    }).join("\n\n");
  }

  /* Human (Rust-like) -> Canonical Dit (.dt) */
  function tokenizeHuman(src) {
    var toks = [];
    var i = 0;
    var n = src.length;
    while (i < n) {
      var ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === "/" && src[i + 1] === "/") {
        while (i < n && src[i] !== "\n") i++;
        continue;
      }
      if (ch === "/" && src[i + 1] === "*") {
        var end = src.indexOf("*/", i + 2);
        var comment = end === -1 ? src.slice(i + 2) : src.slice(i + 2, end);
        var em = comment.match(/@([a-zA-Z]+)/);
        if (em) toks.push({ t: "eff", v: em[1] });
        i = end === -1 ? n : end + 2;
        continue;
      }
      if (ch === '"') {
        var s = "";
        i++;
        while (i < n && src[i] !== '"') {
          if (src[i] === "\\" && i + 1 < n) {
            i++;
            s += "\\" + src[i];
          } else {
            s += src[i];
          }
          i++;
        }
        i++;
        toks.push({ t: "str", v: s });
        continue;
      }
      if (src.slice(i, i + 2) === "->" || src.slice(i, i + 2) === "==" || src.slice(i, i + 2) === "!=") {
        toks.push({ t: "sym", v: src.slice(i, i + 2) });
        i += 2;
        continue;
      }
      if ("(){},;:=+-*/<>".indexOf(ch) !== -1) {
        toks.push({ t: "sym", v: ch });
        i++;
        continue;
      }
      if (/[0-9]/.test(ch)) {
        var num = "";
        while (i < n && /[0-9]/.test(src[i])) { num += src[i]; i++; }
        toks.push({ t: "num", v: num });
        continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        var id = "";
        while (i < n && /[a-zA-Z0-9_]/.test(src[i])) { id += src[i]; i++; }
        toks.push({ t: "id", v: id });
        continue;
      }
      throw new Error("Unexpected character in human code: '" + ch + "'");
    }
    return toks;
  }

  function humanToDit(src) {
    var toks = tokenizeHuman(src);
    var i = 0;
    var fnNameToId = { main: 0 };
    var nextAutoId = 1;
    var outLines = [];

    function peek() { return toks[i]; }
    function next() { return toks[i++]; }
    function expect(v) {
      var tk = next();
      if (!tk || tk.v !== v) throw new Error("Expected '" + v + "', got " + (tk ? "'" + tk.v + "'" : "EOF"));
      return tk;
    }

    function parseSlotName(name, env) {
      if (name in env) return env[name];
      var sm = name.match(/^s([0-7])$/);
      if (sm) return parseInt(sm[1], 10);
      var used = Object.keys(env).map(function (k) { return env[k]; });
      for (var s = 0; s < 8; s++) {
        if (used.indexOf(s) === -1) {
          env[name] = s;
          return s;
        }
      }
      throw new Error("No free local slot (0..7) for variable '" + name + "'");
    }

    function parsePrimary(env) {
      var tk = next();
      if (!tk) throw new Error("Unexpected end of expression");
      if (tk.v === "(") {
        var inner = parseExpr(env);
        expect(")");
        return inner;
      }
      if (tk.v === "-" && peek() && peek().t === "num") {
        return "#-" + next().v;
      }
      if (tk.t === "num") return "#" + tk.v;
      if (tk.v === "if") {
        var cond = parseExpr(env);
        expect("{");
        var th = parseBlock(env);
        expect("}");
        expect("else");
        expect("{");
        var el = parseBlock(env);
        expect("}");
        return "~ " + cond + " " + th + " " + el;
      }
      if (tk.v === "while") {
        var wc = parseExpr(env);
        expect("{");
        var wb = parseBlock(env);
        expect("}");
        return "W " + wc + " " + wb;
      }
      if (tk.v === "scope") {
        expect("{");
        var kb = parseBlock(env);
        expect("}");
        return "k " + kb;
      }
      if (tk.t === "id") {
        if (peek() && peek().v === "(") {
          next();
          var args = [];
          if (peek() && peek().v !== ")") {
            args.push(peek().t === "str" ? next() : parseExpr(env));
            while (peek() && peek().v === ",") {
              next();
              args.push(peek().t === "str" ? next() : parseExpr(env));
            }
          }
          expect(")");
          if (tk.v === "print") {
            var arg0 = args[0];
            if (arg0 && arg0.t === "str") return 'P"' + arg0.v + '"';
            return "p " + arg0;
          }
          if (tk.v === "println") return "p " + args[0];
          if (tk.v === "alloc") return "H" + args[0];
          if (tk.v === "get") return "]" + args[0];
          if (tk.v === "set") return "[ " + args[0] + " " + args[1];
          var fid = tk.v in fnNameToId ? fnNameToId[tk.v] : null;
          if (fid === null) {
            var fm = tk.v.match(/^f(\d+)$/);
            if (fm) fid = parseInt(fm[1], 10);
            else throw new Error("Unknown function '" + tk.v + "'");
          }
          return "c" + fid + (args.length ? " " + args.join(" ") : "");
        }
        return String(parseSlotName(tk.v, env));
      }
      throw new Error("Unexpected token '" + tk.v + "'");
    }

    function parseMul(env) {
      var left = parsePrimary(env);
      while (peek() && (peek().v === "*" || peek().v === "/")) {
        var op = next().v;
        left = op + " " + left + " " + parsePrimary(env);
      }
      return left;
    }

    function parseAdd(env) {
      var left = parseMul(env);
      while (peek() && (peek().v === "+" || peek().v === "-")) {
        var op = next().v;
        left = op + " " + left + " " + parseMul(env);
      }
      return left;
    }

    function parseExpr(env) {
      var left = parseAdd(env);
      if (peek() && ["==", "!=", "<", ">"].indexOf(peek().v) !== -1) {
        var op = next().v;
        var dtOp = op === "==" ? "=" : op === "!=" ? "!" : op;
        left = dtOp + " " + left + " " + parseAdd(env);
      }
      return left;
    }

    function parseStmt(env) {
      if (peek() && peek().v === "let") {
        next();
        var vname = next().v;
        expect("=");
        var slot = parseSlotName(vname, env);
        return "L" + slot + " " + parseExpr(env);
      }
      return parseExpr(env);
    }

    function parseBlock(env) {
      var stmts = [];
      while (peek() && peek().v !== "}") {
        stmts.push(parseStmt(env));
        if (peek() && peek().v === ";") next();
      }
      if (!stmts.length) throw new Error("Empty block");
      var acc = stmts[stmts.length - 1];
      for (var k = stmts.length - 2; k >= 0; k--) {
        acc = "S " + stmts[k] + " " + acc;
      }
      return acc;
    }

    while (i < toks.length) {
      expect("fn");
      var fnName = next().v;
      var id;
      if (fnName === "main") {
        id = 0;
      } else {
        var fm = fnName.match(/^f(\d+)$/);
        if (fm) id = parseInt(fm[1], 10);
        else id = nextAutoId++;
      }
      fnNameToId[fnName] = id;

      expect("(");
      var env = {};
      var ptypes = "";
      var pslot = 0;
      while (peek() && peek().v !== ")") {
        var pn = next().v;
        env[pn] = pslot++;
        expect(":");
        var pt = next().v;
        ptypes += pt === "bool" ? "b" : "i";
        if (peek() && peek().v === ",") next();
      }
      expect(")");
      expect("->");
      var retTok = next().v;
      var rtype = "i";
      if (retTok === "(") { expect(")"); rtype = "v"; }
      else if (retTok === "bool") rtype = "b";
      var eff = "";
      if (peek() && peek().t === "eff") {
        eff = "@" + next().v;
      }
      expect("{");
      var body = parseBlock(env);
      expect("}");
      outLines.push("f" + id + " " + ptypes + ">" + rtype + eff + " " + body);
    }
    return outLines.join("\n");
  }

  function runDit(dtSrc) {
    var prog = parseDtProgram(dtSrc);
    if (!prog.fns[0]) throw new Error("Missing entry function f0");
    var mem = [];
    var hp = 0;
    var stdout = "";
    var steps = 0;
    var MAX_STEPS = 200000;

    function tick() {
      if (++steps > MAX_STEPS) throw new Error("Execution stopped: step limit exceeded (" + MAX_STEPS + ")");
    }

    function evalNode(node, slots) {
      tick();
      if (node.k === "num") return node.v | 0;
      if (node.k === "slot") return (slots[node.v] || 0) | 0;
      if (node.k === "P") { stdout += node.v; return 0; }
      if (node.k === "p") { stdout += String(evalNode(node.a, slots)) + "\n"; return 0; }
      if (node.k === "H") {
        var n = evalNode(node.a, slots) | 0;
        if (n < 0) throw new Error("Runtime safety trap (exit 2): negative allocation H " + n);
        var base = hp;
        hp += n;
        for (var i = base; i < hp; i++) mem[i] = 0;
        return base;
      }
      if (node.k === "]") {
        var ri = evalNode(node.a, slots) | 0;
        if (ri < 0 || ri >= hp) throw new Error("Runtime safety trap (exit 2): array load OOB index " + ri);
        return mem[ri] | 0;
      }
      if (node.k === "[") {
        var wi = evalNode(node.a, slots) | 0;
        var wv = evalNode(node.b, slots) | 0;
        if (wi < 0 || wi >= hp) throw new Error("Runtime safety trap (exit 2): array store OOB index " + wi);
        mem[wi] = wv;
        return 0;
      }
      if (node.k === "k") {
        var saved = hp;
        var res = evalNode(node.a, slots);
        hp = saved;
        return res;
      }
      if (node.k === "L") {
        slots[node.s] = evalNode(node.a, slots) | 0;
        return 0;
      }
      if (node.k === "S") {
        evalNode(node.a, slots);
        return evalNode(node.b, slots);
      }
      if (node.k === "W") {
        while (evalNode(node.c, slots)) {
          evalNode(node.b, slots);
        }
        return 0;
      }
      if (node.k === "~") {
        return evalNode(node.c, slots) ? evalNode(node.t, slots) : evalNode(node.e, slots);
      }
      if (node.k === "op") {
        var a = evalNode(node.a, slots) | 0;
        var b = evalNode(node.b, slots) | 0;
        if (node.op === "+") return (a + b) | 0;
        if (node.op === "-") return (a - b) | 0;
        if (node.op === "*") return Math.imul(a, b);
        if (node.op === "/") {
          if (b === 0) throw new Error("Runtime safety trap (exit 2): division by zero");
          return (a / b) | 0;
        }
        if (node.op === "=") return a === b ? 1 : 0;
        if (node.op === "!") return a !== b ? 1 : 0;
        if (node.op === "<") return a < b ? 1 : 0;
        if (node.op === ">") return a > b ? 1 : 0;
      }
      if (node.k === "c") {
        var fn = prog.fns[node.id];
        if (!fn) throw new Error("Unknown function f" + node.id);
        var child = [0, 0, 0, 0, 0, 0, 0, 0];
        for (var ai = 0; ai < node.args.length; ai++) {
          child[ai] = evalNode(node.args[ai], slots) | 0;
        }
        return evalNode(fn.body, child);
      }
      return 0;
    }

    evalNode(prog.fns[0].body, [0, 0, 0, 0, 0, 0, 0, 0]);
    return {
      stdout: stdout,
      bytes: dtSrc.length,
      estTokens: Math.max(1, Math.ceil(dtSrc.length / 4)),
      effects: prog.effects,
      steps: steps
    };
  }

  var API = {
    PRESETS: PRESETS,
    ditToHuman: ditToHuman,
    humanToDit: humanToDit,
    runDit: runDit
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = API;
    return;
  }

  root.DitPlayground = API;

  function initUI() {
    var dtInput = document.getElementById("pg-dit");
    var humanInput = document.getElementById("pg-human");
    var presetSel = document.getElementById("pg-preset");
    var outEl = document.getElementById("pg-output");
    var metaEl = document.getElementById("pg-meta");
    var btnToHuman = document.getElementById("pg-to-human");
    var btnToDit = document.getElementById("pg-to-dit");
    var btnRun = document.getElementById("pg-run");
    if (!dtInput || !humanInput) return;

    function showStatus(text, isErr) {
      if (!outEl) return;
      outEl.textContent = text;
      outEl.classList.toggle("is-error", !!isErr);
    }

    function updateMeta(info) {
      if (!metaEl) return;
      var eff = info.effects && info.effects.length ? "@" + info.effects.join("") : "pure";
      metaEl.textContent = info.bytes + " B | ~" + info.estTokens + " tokens | effects: " + eff + " | " + info.steps + " steps";
    }

    function loadPreset(key) {
      var p = PRESETS[key];
      if (!p) return;
      dtInput.value = p.dt;
      humanInput.value = p.human;
      try {
        var res = runDit(p.dt);
        showStatus(res.stdout || "(no output)", false);
        updateMeta(res);
      } catch (e) {
        showStatus("Error: " + e.message, true);
      }
    }

    if (presetSel) {
      presetSel.addEventListener("change", function () {
        loadPreset(presetSel.value);
      });
    }

    if (btnToHuman) {
      btnToHuman.addEventListener("click", function () {
        try {
          humanInput.value = ditToHuman(dtInput.value);
          showStatus("Converted Dit (.dt) -> Human view.", false);
        } catch (e) {
          showStatus("Convert error: " + e.message, true);
        }
      });
    }

    if (btnToDit) {
      btnToDit.addEventListener("click", function () {
        try {
          dtInput.value = humanToDit(humanInput.value);
          var res = runDit(dtInput.value);
          updateMeta(res);
          showStatus("Compiled Human -> Dit (.dt).\n\nOutput:\n" + (res.stdout || "(no output)"), false);
        } catch (e) {
          showStatus("Compile error: " + e.message, true);
        }
      });
    }

    if (btnRun) {
      btnRun.addEventListener("click", function () {
        try {
          var res = runDit(dtInput.value);
          updateMeta(res);
          showStatus(res.stdout || "(no output)", false);
        } catch (e) {
          showStatus("Error: " + e.message, true);
        }
      });
    }

    document.querySelectorAll(".pg-copy-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(btn.getAttribute("data-target"));
        if (!target || !navigator.clipboard) return;
        navigator.clipboard.writeText(target.value).then(function () {
          var orig = btn.textContent;
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = orig; }, 1200);
        });
      });
    });

    loadPreset("loop");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUI);
  } else {
    initUI();
  }
})(typeof window !== "undefined" ? window : globalThis);
