'use strict';

(function (global) {
  const HISTORY_KEY = 'calc-auto-history';
  const MEMORY_KEY = 'calc-auto-memory';
  const MAX_HISTORY = 50;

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

  function opToSymbol(op) {
    if (op === '*') return '×';
    if (op === '/') return '÷';
    return op;
  }

  function loadJsonArray(key) {
    try {
      if (typeof localStorage === 'undefined') {
        return [];
      }
      const raw = localStorage.getItem(key);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function loadMemory(key) {
    try {
      if (typeof localStorage === 'undefined') {
        return 0;
      }
      const raw = localStorage.getItem(key);
      if (raw === null || raw === '') {
        return 0;
      }
      const n = parseFloat(raw);
      return Number.isNaN(n) ? 0 : n;
    } catch (e) {
      return 0;
    }
  }

  function createEngine(options) {
    const persist = !!(options && options.persist === true);

    let accumulator = 0;
    let pendingOperator = null;
    let entry = '';
    let entryActive = false;
    let afterEquals = false;
    let errorState = false;
    let memory = 0;
    let history = [];

    if (persist) {
      history = loadJsonArray(HISTORY_KEY).slice(-MAX_HISTORY);
      memory = loadMemory(MEMORY_KEY);
    }

    function saveHistory() {
      if (!persist || typeof localStorage === 'undefined') {
        return;
      }
      try {
        localStorage.setItem(
          HISTORY_KEY,
          JSON.stringify(history.slice(-MAX_HISTORY))
        );
      } catch (e) {
        /* ignore */
      }
    }

    function saveMemory() {
      if (!persist || typeof localStorage === 'undefined') {
        return;
      }
      try {
        localStorage.setItem(MEMORY_KEY, String(memory));
      } catch (e) {
        /* ignore */
      }
    }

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

    function recordHistory(expression, result) {
      if (!persist) {
        return;
      }
      const item = {
        expression: String(expression),
        result: String(result),
        timestamp: Date.now(),
      };
      history.push(item);
      if (history.length > MAX_HISTORY) {
        history = history.slice(-MAX_HISTORY);
      }
      saveHistory();
    }

    function currentDisplayNumber() {
      if (errorState) {
        return NaN;
      }
      return readOperand();
    }

    function memoryAdjust(delta) {
      if (errorState) {
        return;
      }
      const value = currentDisplayNumber();
      if (Number.isNaN(value)) {
        return;
      }
      memory += delta;
      if (Object.is(memory, -0)) {
        memory = 0;
      }
      saveMemory();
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
        let expression = '';
        const hadPending = pendingOperator !== null;

        if (pendingOperator !== null) {
          const left = accumulator;
          const value = readOperand();
          if (Number.isNaN(value)) {
            enterError();
            return;
          }
          expression =
            formatDisplay(left) +
            opToSymbol(pendingOperator) +
            formatDisplay(value);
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
          expression = formatDisplay(value);
        } else {
          expression = formatDisplay(accumulator);
        }

        const resultStr = formatDisplay(accumulator);
        if (hadPending || entryActive || entry !== '') {
          recordHistory(expression, resultStr);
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

      getHistory() {
        return history.slice();
      },

      clearHistory() {
        history = [];
        saveHistory();
      },

      memoryClear() {
        memory = 0;
        saveMemory();
      },

      memoryRecall() {
        if (errorState) {
          return;
        }
        entry = formatDisplay(memory);
        entryActive = true;
        afterEquals = false;
      },

      memoryAdd() {
        memoryAdjust(currentDisplayNumber());
      },

      memoryPlus() {
        this.memoryAdd();
      },

      memorySubtract() {
        memoryAdjust(-currentDisplayNumber());
      },

      memoryMinus() {
        this.memorySubtract();
      },
    };
  }

  global.CalcEngine = {
    create: createEngine,
  };

  function bindCalculatorUi() {
    const engine = global.CalcEngine.create({ persist: true });
    const displayEl =
      document.querySelector('[data-display]') ||
      document.getElementById('display') ||
      document.querySelector('[role="status"][aria-live]') ||
      document.querySelector('.display') ||
      document.querySelector('output');

    const historyListEl =
      document.getElementById('history-list') ||
      document.querySelector('[data-history]') ||
      (document.querySelector('[aria-label="Calculation history"]') &&
        document.querySelector(
          '[aria-label="Calculation history"] ol, [aria-label="Calculation history"] ul'
        ));

    function refreshDisplay() {
      if (displayEl) {
        displayEl.textContent = engine.getDisplay();
      }
    }

    function refreshHistoryList() {
      if (!historyListEl) {
        return;
      }
      const items = engine.getHistory();
      historyListEl.innerHTML = '';
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        const li = document.createElement('li');
        li.textContent = item.expression + ' = ' + item.result;
        historyListEl.appendChild(li);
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
        'clear all': 'C',
        backspace: 'Backspace',
        decimal: '.',
        'decimal point': '.',
        percent: '%',
        negate: '±',
        'memory clear': 'MC',
        'memory recall': 'MR',
        'memory add': 'M+',
        'memory subtract': 'M-',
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

    function handleMemoryKey(key) {
      if (key === 'MC') {
        engine.memoryClear();
        return true;
      }
      if (key === 'MR') {
        engine.memoryRecall();
        return true;
      }
      if (key === 'M+') {
        engine.memoryAdd();
        return true;
      }
      if (key === 'M-') {
        engine.memorySubtract();
        return true;
      }
      return false;
    }

    function handleInput(key) {
      if (handleMemoryKey(key)) {
        refreshDisplay();
        return;
      }
      if (/^[0-9]$/.test(key)) {
        engine.digit(key);
      } else if (key === '+' || key === '-' || key === '*' || key === '/') {
        engine.operation(key);
      } else if (key === '=') {
        engine.equals();
        refreshHistoryList();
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
      if (
        btn.id === 'clear-history' ||
        btn.hasAttribute('data-clear-history')
      ) {
        return;
      }
      btn.addEventListener('click', () => {
        handleInput(resolveKeyFromButton(btn));
      });
    });

    document
      .querySelectorAll(
        '#clear-history, [data-clear-history], button[aria-label="Clear history"]'
      )
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          engine.clearHistory();
          refreshHistoryList();
        });
      });

    function isCalculatorControl(el) {
      if (!el || el === document.body || el === document.documentElement) {
        return false;
      }
      if (el.tagName === 'BUTTON') {
        return true;
      }
      return el.getAttribute('role') === 'button';
    }

    function onKeydown(ev) {
      const active = document.activeElement;
      if (
        isCalculatorControl(active) &&
        (ev.key === 'Enter' || ev.key === ' ')
      ) {
        return;
      }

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
    refreshHistoryList();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bindCalculatorUi);
    } else {
      bindCalculatorUi();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);