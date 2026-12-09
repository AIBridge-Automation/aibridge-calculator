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
    const abs = Math.abs(n);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
      return n.toPrecision(12).replace(/\.?0+e/, 'e');
    }
    const raw = String(n);
    if (raw.includes('e') || raw.includes('E')) {
      return parseFloat(n.toPrecision(12)).toString();
    }
    const rounded = parseFloat(parseFloat(n.toPrecision(12)).toString());
    let out = String(rounded);
    if (out.includes('.')) {
      out = out.replace(/\.?0+$/, '');
    }
    return out || '0';
  }

  function parseEntry(entry) {
    if (entry === '' || entry === '-' || entry === '.') {
      return entry === '-' ? -0 : 0;
    }
    const n = parseFloat(entry);
    return Number.isNaN(n) ? NaN : n;
  }

  function entrySignificantLength(entry) {
    const core = entry.replace(/^-/, '').replace('.', '').replace(/^0+/, '');
    return core.length;
  }

  function createEngine() {
    let accumulator = 0;
    let pendingOperator = null;
    let entry = '';
    let entryActive = false;
    let afterEquals = false;
    let errorState = false;

    function enterError() {
      errorState = true;
      accumulator = NaN;
      pendingOperator = null;
      entry = '';
      entryActive = false;
      afterEquals = true;
    }

    function displayValue() {
      if (errorState || Number.isNaN(accumulator)) {
        return 'Error';
      }
      if (entryActive || entry !== '') {
        if (entry === '' || entry === '-') {
          return entry === '-' ? '-' : '0';
        }
        if (entry === '.' || entry === '-.') {
          return entry;
        }
        if (entry.endsWith('.') || entry.endsWith('-.')) {
          return entry;
        }
        const parsed = parseEntry(entry);
        if (Number.isNaN(parsed)) {
          return 'Error';
        }
        return formatDisplay(parsed);
      }
      return formatDisplay(accumulator);
    }

    function readOperand() {
      if (entryActive || entry !== '') {
        const n = parseEntry(entry);
        return Number.isNaN(n) ? NaN : n;
      }
      return accumulator;
    }

    function setOperator(op) {
      if (errorState) {
        return;
      }
      const value = readOperand();
      if (Number.isNaN(value)) {
        enterError();
        return;
      }
      if (pendingOperator !== null && (entryActive || entry !== '')) {
        accumulator = applyOp(pendingOperator, accumulator, value);
        if (Number.isNaN(accumulator) || !Number.isFinite(accumulator)) {
          enterError();
          return;
        }
      } else if (pendingOperator === null) {
        accumulator = value;
      }
      pendingOperator = op;
      entry = '';
      entryActive = false;
      afterEquals = false;
    }

    function resetAfterEqualsForEntry() {
      if (afterEquals || errorState) {
        accumulator = 0;
        pendingOperator = null;
        entry = '';
        entryActive = false;
        afterEquals = false;
        errorState = false;
      }
    }

    function resetClear() {
      accumulator = 0;
      pendingOperator = null;
      entry = '';
      entryActive = false;
      afterEquals = false;
      errorState = false;
    }

    return {
      digit(d) {
        const ch = String(d);
        if (!/^[0-9]$/.test(ch)) {
          return;
        }
        resetAfterEqualsForEntry();
        entryActive = true;
        if (entry === '0') {
          entry = ch;
        } else if (entry === '-') {
          entry = '-' + ch;
        } else {
          if (entrySignificantLength(entry) >= 12) {
            return;
          }
          entry += ch;
        }
      },

      decimal() {
        resetAfterEqualsForEntry();
        entryActive = true;
        if (entry.includes('.')) {
          return;
        }
        if (entry === '' || entry === '-') {
          entry = entry + '0.';
        } else {
          entry += '.';
        }
      },

      operation(op) {
        const allowed = ['+', '-', '*', '/'];
        if (!allowed.includes(op)) {
          return;
        }
        if (errorState) {
          return;
        }
        setOperator(op);
      },

      percent() {
        if (errorState) {
          return;
        }
        let baseEntry = entry;
        if (!entryActive && entry === '') {
          baseEntry = formatDisplay(accumulator).replace(/^-/, '');
          if (accumulator < 0) {
            baseEntry = '-' + baseEntry;
          }
          entryActive = true;
        }

        const parsed = parseEntry(baseEntry);
        if (Number.isNaN(parsed)) {
          enterError();
          return;
        }

        let result;
        if (pendingOperator === '+' || pendingOperator === '-') {
          result = accumulator * (parsed / 100);
        } else if (pendingOperator === '*' || pendingOperator === '/') {
          result = parsed / 100;
        } else {
          result = parsed / 100;
        }

        if (Number.isNaN(result) || !Number.isFinite(result)) {
          enterError();
          return;
        }

        entry = formatDisplay(result);
        entryActive = true;
        afterEquals = false;
      },

      negate() {
        if (errorState) {
          return;
        }
        if (afterEquals) {
          accumulator = -accumulator;
          return;
        }
        if (entryActive || entry !== '') {
          if (entry.startsWith('-')) {
            entry = entry.slice(1);
            if (entry === '') {
              entryActive = false;
            }
          } else {
            entry = '-' + entry;
            entryActive = true;
          }
        } else {
          accumulator = -accumulator;
        }
      },

      equals() {
        if (errorState) {
          return;
        }
        if (pendingOperator !== null) {
          const value = readOperand();
          if (Number.isNaN(value)) {
            enterError();
            return;
          }
          accumulator = applyOp(pendingOperator, accumulator, value);
          if (Number.isNaN(accumulator) || !Number.isFinite(accumulator)) {
            enterError();
            return;
          }
        } else if (entryActive || entry !== '') {
          const value = parseEntry(entry);
          if (Number.isNaN(value)) {
            enterError();
            return;
          }
          accumulator = value;
        }
        pendingOperator = null;
        entry = '';
        entryActive = false;
        afterEquals = true;
      },

      clear() {
        resetClear();
      },

      backspace() {
        if (errorState) {
          resetClear();
          return;
        }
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
          if (entry === '' || entry === '-') {
            if (entry === '') {
              entryActive = false;
            }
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
        decimal: '.',
        percent: '%',
        negate: '±',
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
        '±': '±',
        '+/-': '±',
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
      } else if (key === '.') {
        engine.decimal();
      } else if (key === '%') {
        engine.percent();
      } else if (key === '±' || key === '+/-') {
        engine.negate();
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
      } else if (ev.key === 'Backspace') {
        key = 'Backspace';
      } else if (ev.key >= '0' && ev.key <= '9') {
        key = ev.key;
      } else if (
        ev.key === '+' ||
        ev.key === '-' ||
        ev.key === '*' ||
        ev.key === '/' ||
        ev.key === '=' ||
        ev.key === '.' ||
        ev.key === '%'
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