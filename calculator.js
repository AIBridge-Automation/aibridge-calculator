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

      backspace() {
        if (afterEquals) {
          accumulator = 0;
          pendingOperator = null;
          entry = '';
          entryActive = false;
          afterEquals = false;
          return;
        }
        if (entryActive && entry.length > 0) {
          entry = entry.slice(0, -1);
          if (entry === '') {
            entryActive = false;
          }
        }
      },

      getDisplay() {
        return displayValue();
      },
    };
  }

  global.CalcEngine = {
    create: createEngine,
  };

  function bindCalculatorUi() {
    const engine = global.CalcEngine.create();
    const displayEl =
      document.querySelector('[data-display]') ||
      document.getElementById('display') ||
      document.querySelector('[role="status"][aria-live]') ||
      document.querySelector('.display') ||
      document.querySelector('output');

    function refreshDisplay() {
      if (displayEl) {
        displayEl.textContent = engine.getDisplay();
      }
    }

    function resolveKeyFromButton(btn) {
      const dk = btn.getAttribute('data-key') || btn.getAttribute('data-value');
      if (dk) {
        return dk;
      }
      const label = (btn.getAttribute('aria-label') || '').toLowerCase();
      const labelMap = {
        add: '+',
        subtract: '-',
        multiply: '*',
        divide: '/',
        equals: '=',
        clear: 'C',
        backspace: 'Backspace',
      };
      if (label && labelMap[label]) {
        return labelMap[label];
      }
      const text = (btn.textContent || '').trim();
      const textMap = {
        '×': '*',
        '÷': '/',
        '−': '-',
        AC: 'C',
        '⌫': 'Backspace',
      };
      return textMap[text] || text;
    }

    function handleInput(key) {
      if (/^[0-9]$/.test(key)) {
        engine.digit(key);
      } else if (key === '+' || key === '-' || key === '*' || key === '/') {
        engine.operation(key);
      } else if (key === '=') {
        engine.equals();
      } else if (key === 'C' || key === 'c') {
        engine.clear();
      } else if (key === 'Backspace') {
        engine.backspace();
      }
      refreshDisplay();
    }

    document.querySelectorAll('button, [role="button"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleInput(resolveKeyFromButton(btn));
      });
    });

    function onKeydown(ev) {
      let key = null;
      if (ev.key === 'Escape' || ev.key === 'c' || ev.key === 'C') {
        key = 'C';
      } else if (ev.key >= '0' && ev.key <= '9') {
        key = ev.key;
      } else if (
        ev.key === '+' ||
        ev.key === '-' ||
        ev.key === '*' ||
        ev.key === '/' ||
        ev.key === '='
      ) {
        key = ev.key;
      } else if (ev.key === 'Enter') {
        key = '=';
      }
      if (key !== null) {
        ev.preventDefault();
        handleInput(key);
      }
    }

    document.addEventListener('keydown', onKeydown);

    global.__calcKeyboardTest = function (key) {
      handleInput(String(key));
    };

    refreshDisplay();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bindCalculatorUi);
    } else {
      bindCalculatorUi();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);