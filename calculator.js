'use strict';

(function (global) {
  function applyOp(op, a, b) {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
      default:
        return b;
    }
  }

  function formatDisplay(n) {
    if (Number.isNaN(n) || !Number.isFinite(n)) {
      return 'Error';
    }
    if (Object.is(n, -0)) {
      n = 0;
    }
    const raw = String(n);
    if (raw.includes('e') || raw.includes('E')) {
      return raw;
    }
    const rounded = parseFloat(parseFloat(n.toPrecision(15)).toString());
    let out = String(rounded);
    if (out.includes('.')) {
      out = out.replace(/\.?0+$/, '');
    }
    return out || '0';
  }

  function parseEntry(entry) {
    if (entry === '' || entry === '-' || entry === '.') {
      return 0;
    }
    const n = parseFloat(entry);
    return Number.isNaN(n) ? 0 : n;
  }

  function createEngine() {
    let accumulator = 0;
    let pendingOperator = null;
    let entry = '';
    let entryActive = false;
    let afterEquals = false;

    function displayValue() {
      if (entryActive || entry !== '') {
        if (entry === '' || entry === '-') {
          return entry === '-' ? '-' : '0';
        }
        if (entry.endsWith('.')) {
          return entry;
        }
        return formatDisplay(parseEntry(entry));
      }
      return formatDisplay(accumulator);
    }

    function readOperand() {
      if (entryActive || entry !== '') {
        return parseEntry(entry);
      }
      return accumulator;
    }

    function setOperator(op) {
      const value = readOperand();
      if (pendingOperator !== null && (entryActive || entry !== '')) {
        accumulator = applyOp(pendingOperator, accumulator, value);
      } else if (pendingOperator === null) {
        accumulator = value;
      }
      pendingOperator = op;
      entry = '';
      entryActive = false;
      afterEquals = false;
    }

    return {
      digit(d) {
        const ch = String(d);
        if (!/^[0-9]$/.test(ch)) {
          return;
        }
        if (afterEquals) {
          accumulator = 0;
          pendingOperator = null;
          entry = ch;
          entryActive = true;
          afterEquals = false;
          return;
        }
        entryActive = true;
        if (entry === '0') {
          entry = ch;
        } else {
          entry += ch;
        }
      },

      operation(op) {
        const allowed = ['+', '-', '*', '/'];
        if (!allowed.includes(op)) {
          return;
        }
        setOperator(op);
      },

      equals() {
        if (pendingOperator !== null) {
          const value = readOperand();
          accumulator = applyOp(pendingOperator, accumulator, value);
        } else if (entryActive || entry !== '') {
          accumulator = parseEntry(entry);
        }
        pendingOperator = null;
        entry = '';
        entryActive = false;
        afterEquals = true;
      },

      clear() {
        accumulator = 0;
        pendingOperator = null;
        entry = '';
        entryActive = false;
        afterEquals = false;
      },

      getDisplay() {
        return displayValue();
      },
    };
  }

  global.CalcEngine = {
    create: createEngine,
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);