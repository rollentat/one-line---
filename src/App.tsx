import React, { useState, useEffect, useMemo } from 'react';
import { MathCanvas } from './components/MathCanvas';
import { Katex } from './components/Katex';
import { Tooltip } from './components/Tooltip';
import { motion } from 'motion/react';
import { SlidersHorizontal, Sparkles, BookOpen, Edit3, RotateCcw, Activity, TrendingUp, AreaChart, Search, Info } from 'lucide-react';
import * as math from 'mathjs';

const PALETTE = ['#F27D26', '#00E5FF', '#FF4081', '#B388FF', '#00E676', '#FFD600'];
const BUILT_IN_VARS = new Set(['x', 'y', 'pi', 'e', 'i', 'tau']);

interface ParamConfig {
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
}

// Define the available formulas and their parameters
const PREDEFINED_FORMULAS = [
  {
    id: 'quadratic',
    name: '抛物线魔法',
    latexTemplate: 'y = {a}x^2 + {b}x + {c}',
    mathjsFormula: 'a * x^2 + b * x + c',
    params: {
      a: { value: 1, min: -5, max: 5, step: 0.1, color: '#F27D26' }, // Orange
      b: { value: 0, min: -10, max: 10, step: 0.5, color: '#00E5FF' }, // Cyan
      c: { value: 0, min: -10, max: 10, step: 0.5, color: '#FF4081' }, // Pink
    },
    guide: '试着把橙色的 a 拖到 0 以下，看看抛物线是不是不高兴（开口朝下）了？',
    curveColor: '#00E5FF',
    properties: (p: Record<string, number>) => [
      { label: '类型', value: '二次函数 (抛物线)', desc: '最高次项为2的多项式函数，图像为抛物线' },
      { label: '开口方向', value: p.a > 0 ? '向上 ∪' : (p.a < 0 ? '向下 ∩' : '直线'), desc: '由二次项系数 a 的正负决定' },
      { label: '对称轴', value: `x = ${(-p.b / (2 * p.a)).toFixed(2)}`, desc: '抛物线的中心轴线，公式为 x = -b/2a' },
      { label: '顶点坐标', value: `(${(-p.b / (2 * p.a)).toFixed(2)}, ${((4 * p.a * p.c - p.b * p.b) / (4 * p.a)).toFixed(2)})`, desc: '抛物线的最高点或最低点' },
    ]
  },
  {
    id: 'sine',
    name: '波浪舞步',
    latexTemplate: 'y = {a}\\sin({b}x + {c})',
    mathjsFormula: 'a * sin(b * x + c)',
    params: {
      a: { value: 2, min: 0, max: 5, step: 0.1, color: '#F27D26' },
      b: { value: 1, min: 0.1, max: 5, step: 0.1, color: '#00E5FF' },
      c: { value: 0, min: -Math.PI, max: Math.PI, step: 0.1, color: '#FF4081' },
    },
    guide: '调整蓝色的 b，看看波浪是变密集了还是变稀疏了？',
    curveColor: '#FF4081',
    properties: (p: Record<string, number>) => [
      { label: '类型', value: '三角函数 (正弦波)', desc: '周期性变化的波形函数' },
      { label: '振幅 (A)', value: Math.abs(p.a).toFixed(2), desc: '波峰偏离平衡位置的最大距离' },
      { label: '周期 (T)', value: Math.abs(p.b) > 0 ? (2 * Math.PI / Math.abs(p.b)).toFixed(2) : '∞', desc: '波形重复一次所需的最小间隔' },
      { label: '初相 (φ)', value: p.c.toFixed(2), desc: 'x=0 时的相位角' },
    ]
  },
  {
    id: 'cubic',
    name: '过山车轨道',
    latexTemplate: 'y = {a}x^3 + {b}x',
    mathjsFormula: 'a * x^3 + b * x',
    params: {
      a: { value: 0.5, min: -2, max: 2, step: 0.1, color: '#F27D26' },
      b: { value: -2, min: -5, max: 5, step: 0.1, color: '#00E5FF' },
    },
    guide: '当橙色的 a 和蓝色的 b 符号相反时，过山车就会有两个弯道哦！',
    curveColor: '#B388FF',
    properties: (p: Record<string, number>) => [
      { label: '类型', value: '三次多项式', desc: '最高次项为3的多项式函数' },
      { label: '奇偶性', value: '奇函数 (关于原点对称)', desc: '满足 f(-x) = -f(x)，图像关于原点中心对称' },
      { label: '极值点', value: p.a * p.b < 0 ? '存在两个极值点' : '无极值点，单调递增/减', desc: '函数图像的波峰或波谷位置' },
    ]
  }
];

const CUSTOM_PRESETS = [
  { label: '正弦波', formula: 'a * sin(b * x + c)' },
  { label: '余弦波', formula: 'a * cos(b * x + c)' },
  { label: '多项式', formula: 'a * x^3 + b * x^2 + c * x + d' },
  { label: '指数', formula: 'a * e^(b * x)' },
  { label: '对数', formula: 'a * log(x, b)' },
  { label: '阻尼振荡', formula: 'a * e^(-b * x) * cos(c * x)' },
  { label: '绝对值', formula: 'a * abs(x - b) + c' },
  { label: '高斯分布', formula: 'a * e^(-((x - b)^2) / (2 * c^2))' },
];

const MATH_KEYS = [
  // Variables & Constants
  { label: 'x', insert: 'x', type: 'var' },
  { label: 'a', insert: 'a', type: 'var' },
  { label: 'b', insert: 'b', type: 'var' },
  { label: 'c', insert: 'c', type: 'var' },
  { label: 'π', insert: 'pi', type: 'const' },
  { label: 'e', insert: 'e', type: 'const' },
  
  // Operators
  { label: '+', insert: '+', type: 'op' },
  { label: '-', insert: '-', type: 'op' },
  { label: '*', insert: '*', type: 'op' },
  { label: '/', insert: '/', type: 'op' },
  { label: '^', insert: '^', type: 'op' },
  { label: '(', insert: '(', type: 'op' },
  { label: ')', insert: ')', type: 'op' },
  
  // Functions
  { label: 'sin', insert: 'sin()', type: 'func' },
  { label: 'cos', insert: 'cos()', type: 'func' },
  { label: 'tan', insert: 'tan()', type: 'func' },
  { label: 'log', insert: 'log()', type: 'func' },
  { label: 'ln', insert: 'log(x, e)', type: 'func' },
  { label: '√', insert: 'sqrt()', type: 'func' },
  { label: '|x|', insert: 'abs()', type: 'func' },
  { label: 'exp', insert: 'exp()', type: 'func' },
];

export default function App() {
  const [activeFormulaId, setActiveFormulaId] = useState(PREDEFINED_FORMULAS[0].id);
  
  // Custom formula state
  const [customFormulaStr, setCustomFormulaStr] = useState('a * sin(b * x)');
  const [customParams, setCustomParams] = useState<Record<string, ParamConfig>>({
    a: { value: 1, min: -5, max: 5, step: 0.1, color: PALETTE[0] },
    b: { value: 1, min: -5, max: 5, step: 0.1, color: PALETTE[1] }
  });
  const [customError, setCustomError] = useState('');
  const [calcMode, setCalcMode] = useState<'none' | 'derivative' | 'integral'>('none');
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleInsertSymbol = (symbol: string) => {
    const input = inputRef.current;
    if (input) {
      const start = input.selectionStart || 0;
      const end = input.selectionEnd || 0;
      const newVal = customFormulaStr.substring(0, start) + symbol + customFormulaStr.substring(end);
      setCustomFormulaStr(newVal);
      
      // Set cursor position after insertion
      setTimeout(() => {
        input.focus();
        const newCursorPos = start + symbol.length;
        // If symbol ends with '()', put cursor inside the parentheses
        const finalPos = symbol.endsWith('()') ? newCursorPos - 1 : newCursorPos;
        input.setSelectionRange(finalPos, finalPos);
      }, 0);
    } else {
      setCustomFormulaStr(prev => prev + symbol);
    }
  };

  const handleKeyboardAction = (action: string) => {
    const input = inputRef.current;
    if (!input) return;

    if (action === 'clear') {
      setCustomFormulaStr('');
      setTimeout(() => input.focus(), 0);
      return;
    }
    
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;

    if (action === 'backspace') {
      if (start === end && start > 0) {
        const newVal = customFormulaStr.substring(0, start - 1) + customFormulaStr.substring(end);
        setCustomFormulaStr(newVal);
        setTimeout(() => {
          input.focus();
          input.setSelectionRange(start - 1, start - 1);
        }, 0);
      } else if (start !== end) {
        const newVal = customFormulaStr.substring(0, start) + customFormulaStr.substring(end);
        setCustomFormulaStr(newVal);
        setTimeout(() => {
          input.focus();
          input.setSelectionRange(start, start);
        }, 0);
      } else {
        setTimeout(() => input.focus(), 0);
      }
      return;
    }

    if (action === 'left') {
      const newPos = Math.max(0, start - 1);
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(newPos, newPos);
      }, 0);
      return;
    }

    if (action === 'right') {
      const newPos = Math.min(customFormulaStr.length, start + 1);
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(newPos, newPos);
      }, 0);
      return;
    }
  };

  // Parse custom formula and extract variables
  useEffect(() => {
    if (activeFormulaId !== 'custom') return;
    try {
      const node = math.parse(customFormulaStr);
      const vars = new Set<string>();
      
      node.traverse((n: any, path: any, parent: any) => {
        if (n.isSymbolNode && !BUILT_IN_VARS.has(n.name)) {
          if (parent && parent.isFunctionNode && parent.fn === n) return;
          vars.add(n.name);
        }
      });
      
      setCustomParams(prev => {
        const next: Record<string, ParamConfig> = {};
        let colorIdx = 0;
        Array.from(vars).forEach(v => {
          if (prev[v]) {
            next[v] = prev[v];
          } else {
            next[v] = { value: 1, min: -10, max: 10, step: 0.1, color: PALETTE[colorIdx % PALETTE.length] };
          }
          colorIdx++;
        });
        return next;
      });
      setCustomError('');
    } catch (e) {
      setCustomError('公式格式有误');
    }
  }, [customFormulaStr, activeFormulaId]);

  const currentFormula = useMemo(() => {
    if (activeFormulaId === 'custom') {
      return {
        id: 'custom',
        name: '✨ 自定义',
        latexTemplate: '', // Generated dynamically
        mathjsFormula: customError ? '0' : customFormulaStr,
        params: customParams as Record<string, ParamConfig>,
        guide: '输入你自己的数学公式，使用 a, b, c 等字母作为参数。支持 sin, cos, sqrt 等函数。',
        curveColor: '#00E676',
      };
    }
    const f = PREDEFINED_FORMULAS.find(f => f.id === activeFormulaId)!;
    return {
      ...f,
      params: f.params as Record<string, ParamConfig>
    };
  }, [activeFormulaId, customFormulaStr, customParams, customError]);

  // State for current parameter values
  const [paramValues, setParamValues] = useState<Record<string, number>>({});

  // Sync paramValues when formula or params change
  useEffect(() => {
    setParamValues(prev => {
      const next = { ...prev };
      let changed = false;
      
      Object.keys(next).forEach(key => {
        if (!currentFormula.params[key]) {
          delete next[key];
          changed = true;
        }
      });

      Object.entries(currentFormula.params as Record<string, ParamConfig>).forEach(([key, param]) => {
        if (next[key] === undefined) {
          next[key] = param.value;
          changed = true;
        }
      });
      
      return changed ? next : prev;
    });
  }, [currentFormula.params]);

  // Reset to defaults when switching predefined formulas
  useEffect(() => {
    if (activeFormulaId !== 'custom') {
      const initial: Record<string, number> = {};
      Object.entries(currentFormula.params as Record<string, ParamConfig>).forEach(([key, param]) => {
        initial[key] = param.value;
      });
      setParamValues(initial);
    }
  }, [activeFormulaId]);

  const handleParamChange = (key: string, value: number) => {
    setParamValues(prev => ({ ...prev, [key]: value }));
  };

  // Generate the LaTeX string with colored parameters
  const generateLatex = () => {
    if (activeFormulaId === 'custom') {
      if (customError) return '\\text{格式错误}';
      if (!customFormulaStr.trim()) return 'y = ?';
      try {
        let latex = math.parse(customFormulaStr).toTex();
        Object.entries(currentFormula.params as Record<string, ParamConfig>).forEach(([key, param]) => {
          const val = paramValues[key] !== undefined ? paramValues[key] : param.value;
          const formattedVal = Number.isInteger(val) ? val.toString() : val.toFixed(1);
          const coloredVal = `\\textcolor{${param.color}}{${formattedVal}}`;
          const regex = new RegExp(`\\b${key}\\b`, 'g');
          latex = latex.replace(regex, coloredVal);
        });
        return `y = ${latex}`;
      } catch (e) {
        return 'y = ?';
      }
    }

    let latex = currentFormula.latexTemplate;
    Object.entries(currentFormula.params as Record<string, ParamConfig>).forEach(([key, param]) => {
      const val = paramValues[key] !== undefined ? paramValues[key] : param.value;
      const formattedVal = Number.isInteger(val) ? val.toString() : val.toFixed(1);
      const coloredVal = `\\textcolor{${param.color}}{${formattedVal}}`;
      latex = latex.replace(`{${key}}`, coloredVal);
    });
    return latex;
  };

  const functionProperties = useMemo(() => {
    if (activeFormulaId !== 'custom') {
      const f = PREDEFINED_FORMULAS.find(f => f.id === activeFormulaId);
      if (f && f.properties) {
        return f.properties(paramValues);
      }
    }
    
    if (customError || !customFormulaStr) return [];
    
    try {
      const compiled = math.compile(customFormulaStr);
      const getY = (x: number) => {
        try {
          const y = compiled.evaluate({ ...paramValues, x });
          return isFinite(y) ? y : NaN;
        } catch {
          return NaN;
        }
      };
      
      const props = [];
      
      // Y-intercept
      const y0 = getY(0);
      if (!isNaN(y0)) {
        props.push({ label: 'Y轴交点', value: `(0, ${y0.toFixed(2)})`, desc: '函数图像与Y轴的交点坐标' });
      }
      
      // Parity
      let isEven = true;
      let isOdd = true;
      for (let x = 1; x <= 5; x++) {
        const y1 = getY(x);
        const y2 = getY(-x);
        if (isNaN(y1) || isNaN(y2)) {
          isEven = false;
          isOdd = false;
          break;
        }
        if (Math.abs(y1 - y2) > 1e-5) isEven = false;
        if (Math.abs(y1 + y2) > 1e-5) isOdd = false;
      }
      
      if (isEven && !isOdd) props.push({ label: '奇偶性', value: '偶函数 (关于Y轴对称)', desc: '满足 f(-x) = f(x)，图像关于Y轴对称' });
      else if (isOdd && !isEven) props.push({ label: '奇偶性', value: '奇函数 (关于原点对称)', desc: '满足 f(-x) = -f(x)，图像关于原点中心对称' });
      else props.push({ label: '奇偶性', value: '非奇非偶', desc: '既不关于Y轴对称，也不关于原点对称' });
      
      // Find roots roughly in [-10, 10]
      const roots = [];
      let lastY = getY(-10);
      for (let x = -9.9; x <= 10; x += 0.1) {
        const y = getY(x);
        if (!isNaN(lastY) && !isNaN(y) && lastY * y <= 0) {
          const rootX = x - 0.1 * y / (y - lastY);
          if (roots.length < 3) {
            roots.push(rootX.toFixed(2));
          }
        }
        lastY = y;
      }
      if (roots.length > 0) {
        props.push({ label: '近似零点', value: `x ≈ ${roots.join(', ')}${roots.length === 3 ? '...' : ''}`, desc: '函数图像与X轴的交点，方程 f(x)=0 的解' });
      } else {
        props.push({ label: '近似零点', value: '[-10,10] 内无实根', desc: '在此区间内函数图像与X轴没有交点' });
      }
      
      return props;
    } catch (e) {
      return [];
    }
  }, [activeFormulaId, customFormulaStr, paramValues, customError]);

  return (
    <div className="h-[100dvh] bg-[#050505] text-white flex flex-col md:flex-row overflow-hidden font-sans selection:bg-white/20">
      
      {/* The Stage (Canvas Area) */}
      <main className="relative w-full h-[40dvh] md:h-[100dvh] md:flex-1 shrink-0">
        {/* Background glow */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#0a0a0a] pointer-events-none z-10" />
        
        {/* Math Canvas */}
        <div className="absolute inset-0">
          <MathCanvas 
            formula={currentFormula.mathjsFormula} 
            params={paramValues} 
            color={currentFormula.curveColor}
            calcMode={calcMode}
          />
        </div>

        {/* Canvas Hint & Legends */}
        <div className="absolute bottom-6 left-6 z-20 pointer-events-none flex flex-col gap-2">
          {calcMode === 'derivative' && (
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-full px-3 py-1.5 flex items-center gap-2 text-[#FFD600] text-[10px] font-medium tracking-wide">
              <div className="w-3 border-b-2 border-dashed border-[#FFD600]"></div>
              <span>导数曲线 f'(x)</span>
            </div>
          )}
          {calcMode === 'integral' && (
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-full px-3 py-1.5 flex items-center gap-2 text-[#00E5FF] text-[10px] font-medium tracking-wide">
              <div className="w-3 h-2 bg-[#00E5FF]/30 border border-[#00E5FF]/50"></div>
              <span>积分面积 ∫f(x)dx</span>
            </div>
          )}
          <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-full px-3 py-1.5 flex items-center gap-2 text-white/40 text-[10px] font-medium tracking-wide">
            <span>支持拖拽平移与滚轮缩放</span>
          </div>
        </div>
      </main>

      {/* The Controller (Interactive Panel) */}
      <aside className="w-full md:w-[420px] lg:w-[480px] bg-[#111111] border-t md:border-t-0 md:border-l border-white/10 flex flex-col flex-1 md:flex-none md:h-[100dvh] z-20 shadow-2xl relative overflow-hidden">
        
        {/* Formula Selector */}
        <div className="p-4 md:p-6 border-b border-white/5 shrink-0 bg-[#111111] z-10">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {PREDEFINED_FORMULAS.map(f => (
              <button
                key={f.id}
                onClick={() => setActiveFormulaId(f.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  activeFormulaId === f.id 
                    ? 'bg-white/10 text-white border border-white/20' 
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5 border border-transparent'
                }`}
              >
                {f.name}
              </button>
            ))}
            <button
              onClick={() => setActiveFormulaId('custom')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                activeFormulaId === 'custom' 
                  ? 'bg-[#00E676]/10 text-[#00E676] border border-[#00E676]/30' 
                  : 'text-white/50 hover:text-white/80 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              自定义
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-white/20">
        {/* Custom Formula Input */}
        {activeFormulaId === 'custom' && (
          <div className="px-4 md:px-6 pt-6 pb-4 space-y-4 shrink-0">
            {/* Mode Selector */}
            <div className="mb-4">
              <div className="flex items-center gap-2 text-white/40 mb-2">
                <Activity className="w-4 h-4" />
                <span className="text-xs font-bold tracking-wider uppercase">微积分模式</span>
              </div>
              <div className="flex bg-black/40 rounded-lg p-1 border border-white/5">
                {[
                  { id: 'none', icon: Activity, label: '函数曲线', desc: '显示原始函数 y = f(x) 的图像' },
                  { id: 'derivative', icon: TrendingUp, label: '导数曲线', desc: '显示导函数 f\'(x)，表示原函数的变化率（切线斜率）' },
                  { id: 'integral', icon: AreaChart, label: '积分面积', desc: '显示定积分 ∫f(x)dx，表示曲线与X轴围成的代数面积' },
                ].map(mode => (
                  <Tooltip key={mode.id} content={mode.desc}>
                    <button
                      onClick={() => setCalcMode(mode.id as any)}
                      className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-all ${
                        calcMode === mode.id 
                          ? 'bg-white/10 text-white shadow-sm' 
                          : 'text-white/40 hover:text-white/70 hover:bg-white/5'
                      }`}
                    >
                      <mode.icon className="w-3 h-3 sm:w-4 sm:h-4" />
                      {mode.label}
                    </button>
                  </Tooltip>
                ))}
              </div>
            </div>

            <div className={`flex items-center gap-3 bg-black/50 border rounded-xl px-4 py-3 transition-colors ${customError ? 'border-red-500/50' : 'border-white/10 focus-within:border-[#00E676]/50'}`}>
              <span className="text-white/50 font-mono italic">y =</span>
              <input
                ref={inputRef}
                type="text"
                value={customFormulaStr}
                onChange={(e) => setCustomFormulaStr(e.target.value)}
                className="bg-transparent border-none outline-none text-white font-mono flex-1 min-w-0"
                placeholder="例如: a * sin(b * x)"
                spellCheck={false}
              />
            </div>
            {customError && <div className="text-red-400 text-xs ml-1">{customError}</div>}
            
            {/* Virtual Math Keyboard */}
            <div className="bg-black/40 rounded-xl p-3 border border-white/10 space-y-2 shadow-inner">
              <div className="flex flex-wrap gap-2">
                {MATH_KEYS.filter(k => k.type === 'var' || k.type === 'const').map((key, idx) => (
                  <button
                    key={idx}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsertSymbol(key.insert)}
                    className={`flex-1 min-w-[36px] py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 border-b-2 ${
                      key.type === 'var' ? 'bg-[#00E676]/10 text-[#00E676] border-[#00E676]/30 hover:bg-[#00E676]/20' :
                      'bg-[#FFD600]/10 text-[#FFD600] border-[#FFD600]/30 hover:bg-[#FFD600]/20'
                    }`}
                  >
                    {key.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {MATH_KEYS.filter(k => k.type === 'op').map((key, idx) => (
                  <button
                    key={idx}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsertSymbol(key.insert)}
                    className="flex-1 min-w-[36px] py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-white/10 text-white/90 border-b-2 border-white/20 hover:bg-white/20 hover:text-white"
                  >
                    {key.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 justify-between">
                <div className="flex flex-wrap gap-2 flex-1">
                  {MATH_KEYS.filter(k => k.type === 'func').map((key, idx) => (
                    <button
                      key={idx}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleInsertSymbol(key.insert)}
                      className="flex-1 min-w-[42px] py-2 rounded-lg text-xs font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-[#00E5FF]/10 text-[#00E5FF] border-b-2 border-[#00E5FF]/30 hover:bg-[#00E5FF]/20"
                    >
                      {key.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 w-full mt-2">
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => handleKeyboardAction('left')} className="flex-1 py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-white/10 text-white/90 border-b-2 border-white/20 hover:bg-white/20">
                    ◀
                  </button>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => handleKeyboardAction('right')} className="flex-1 py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-white/10 text-white/90 border-b-2 border-white/20 hover:bg-white/20">
                    ▶
                  </button>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => handleKeyboardAction('backspace')} className="flex-[2] py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-red-500/10 text-red-400 border-b-2 border-red-500/30 hover:bg-red-500/20">
                    ⌫ 退格
                  </button>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => handleKeyboardAction('clear')} className="flex-[2] py-2 rounded-lg text-sm font-mono font-bold transition-all active:scale-95 active:translate-y-0.5 bg-red-500/10 text-red-400 border-b-2 border-red-500/30 hover:bg-red-500/20">
                    AC 清空
                  </button>
                </div>
              </div>
            </div>

            <div className="flex overflow-x-auto gap-2 pt-4 border-t border-white/5 pb-1 scrollbar-hide">
              {CUSTOM_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => setCustomFormulaStr(preset.formula)}
                  className="px-3 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[10px] font-medium transition-colors border border-white/5 whitespace-nowrap shrink-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Formula Display Area */}
        <div className="p-6 md:p-8 flex items-center justify-center min-h-[120px] bg-[#0A0A0A] border-y border-white/5 relative overflow-hidden shrink-0 shadow-inner">
          {/* Subtle background glow based on curve color */}
          <div 
            className="absolute inset-0 opacity-10 blur-3xl transition-colors duration-500"
            style={{ backgroundColor: currentFormula.curveColor }}
          />
          
          <motion.div
            key={activeFormulaId}
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="text-3xl md:text-4xl relative z-10"
          >
            <Katex math={generateLatex()} block />
          </motion.div>
        </div>

        {/* Sliders Area */}
        <div className="p-5 md:p-6 space-y-8 flex-1 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-white/40">
              <SlidersHorizontal className="w-4 h-4" />
              <span className="text-xs font-bold tracking-wider uppercase">参数控制台</span>
            </div>
            <button 
              onClick={() => {
                const initial: Record<string, number> = {};
                Object.entries(currentFormula.params as Record<string, ParamConfig>).forEach(([key, param]) => {
                  initial[key] = param.value;
                });
                setParamValues(initial);
              }}
              className="text-white/30 hover:text-white/80 transition-colors p-1.5 rounded-md hover:bg-white/5"
              title="重置参数"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {Object.keys(currentFormula.params).length === 0 && (
            <div className="text-white/30 text-sm italic text-center py-8">
              没有检测到可调节的参数。<br/>试着在公式中加入 a, b, c 等字母吧！
            </div>
          )}

          {Object.entries(currentFormula.params as Record<string, ParamConfig>).map(([key, param]) => (
            <div key={key} className="space-y-4">
              <div className="flex justify-between items-end">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-8 h-8 rounded-lg flex items-center justify-center font-mono text-lg font-bold shadow-lg"
                    style={{ 
                      backgroundColor: `${param.color}20`, 
                      color: param.color,
                      border: `1px solid ${param.color}40`
                    }}
                  >
                    <Katex math={key} />
                  </div>
                  <span className="text-white/30 text-sm font-mono">=</span>
                </div>
                <div 
                  className="text-2xl font-mono font-light tracking-tighter"
                  style={{ color: param.color }}
                >
                  {paramValues[key]?.toFixed(1)}
                </div>
              </div>
              
              <div className="relative h-2">
                <input
                  type="range"
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={paramValues[key] || 0}
                  onChange={(e) => handleParamChange(key, parseFloat(e.target.value))}
                  className="absolute w-full h-full opacity-0 cursor-pointer z-10"
                />
                {/* Custom Slider Track */}
                <div className="absolute inset-0 bg-white/5 rounded-full overflow-hidden">
                  <div 
                    className="absolute h-full rounded-full transition-all duration-75 ease-out"
                    style={{ 
                      backgroundColor: param.color,
                      width: `${((paramValues[key] - param.min) / (param.max - param.min)) * 100}%`,
                      boxShadow: `0 0 10px ${param.color}80`
                    }}
                  />
                </div>
                {/* Custom Slider Thumb */}
                <div 
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white shadow-lg pointer-events-none transition-all duration-75 ease-out"
                  style={{ 
                    left: `calc(${((paramValues[key] - param.min) / (param.max - param.min)) * 100}% - 8px)`,
                    border: `2px solid ${param.color}`
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-white/30 px-1">
                <span>{param.min}</span>
                <span>{param.max}</span>
              </div>
            </div>
          ))}

          {/* Function Properties Analysis */}
          {functionProperties.length > 0 && (
            <div className="mt-8 pt-6 border-t border-white/5">
              <div className="flex items-center gap-2 text-white/40 mb-4">
                <Search className="w-4 h-4" />
                <span className="text-xs font-bold tracking-wider uppercase">函数性质分析</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {functionProperties.map((prop, idx) => (
                  <Tooltip key={idx} content={prop.desc}>
                    <div className="bg-white/5 rounded-lg p-3 border border-white/5 flex flex-col gap-1 w-full cursor-help hover:bg-white/10 transition-colors">
                      <span className="text-[10px] text-white/40 uppercase tracking-wider flex items-center gap-1">
                        {prop.label}
                        <Info className="w-3 h-3 opacity-50" />
                      </span>
                      <span className="text-xs font-medium text-white/90 truncate" title={prop.value}>{prop.value}</span>
                    </div>
                  </Tooltip>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* The Guide */}
        <div className="p-4 md:p-6 bg-[#1A1A1A] border-t border-white/5 mt-auto shrink-0">
          <div className="flex gap-4 items-start">
            <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-4 h-4 text-white/60" />
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              {currentFormula.guide}
            </p>
          </div>
        </div>
        </div>

      </aside>
    </div>
  );
}
