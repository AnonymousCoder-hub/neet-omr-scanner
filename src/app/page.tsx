'use client'

import { useState, useRef, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Slider } from '@/components/ui/slider'
import { Upload, FileImage, Download, CheckCircle2, AlertCircle, Loader2, Play, RotateCcw, Save, FolderOpen, Trash2 } from 'lucide-react'

const NUM_COLS = 4
const QUESTIONS_PER_COL = 45
const OPTIONS = 4
const TOTAL = NUM_COLS * QUESTIONS_PER_COL

interface Preset {
  name: string
  createdAt: string
  settings: {
    rectX: number
    rectY: number
    rectW: number
    rectH: number
    col1: number
    col2: number
    col3: number
    col4: number
    optGap: number
    startY: number
    endY: number
    bubbleR: number
  }
}

export default function OMRScanner() {
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)

  // Selection rectangle
  const [rectX, setRectX] = useState(50)
  const [rectY, setRectY] = useState(100)
  const [rectW, setRectW] = useState(300)
  const [rectH, setRectH] = useState(800)
  
  // Column X positions
  const [col1, setCol1] = useState(20)
  const [col2, setCol2] = useState(95)
  const [col3, setCol3] = useState(170)
  const [col4, setCol4] = useState(245)
  
  // Bubble settings
  const [optGap, setOptGap] = useState(15)
  const [startY, setStartY] = useState(15)
  const [endY, setEndY] = useState(700)
  const [bubbleR, setBubbleR] = useState(8)

  // Presets
  const [presets, setPresets] = useState<Preset[]>([])
  const [presetName, setPresetName] = useState('')
  const [showPresetPanel, setShowPresetPanel] = useState(false)
  
  // Processing mode: 'python' or 'js'
  const [processingMode, setProcessingMode] = useState<'python' | 'js'>('python')

  const imgRef = useRef<HTMLImageElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const presetImportRef = useRef<HTMLInputElement>(null)
  const [displayWidth, setDisplayWidth] = useState(300)

  const cols = [col1, col2, col3, col4]

  // Load presets from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('omr-presets')
    if (saved) {
      try {
        setPresets(JSON.parse(saved))
      } catch (e) {
        console.error('Failed to load presets:', e)
      }
    }
  }, [])

  // Save presets to localStorage when changed
  useEffect(() => {
    localStorage.setItem('omr-presets', JSON.stringify(presets))
  }, [presets])

  useEffect(() => {
    const updateDisplayWidth = () => {
      if (imgRef.current) setDisplayWidth(imgRef.current.clientWidth)
    }
    updateDisplayWidth()
    window.addEventListener('resize', updateDisplayWidth)
    return () => window.removeEventListener('resize', updateDisplayWidth)
  }, [image])

  const loadFile = (f: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const w = img.width, h = img.height
        setImgSize({ w, h })
        
        setRectX(Math.round(w * 0.05))
        setRectY(Math.round(h * 0.08))
        setRectW(Math.round(w * 0.35))
        setRectH(Math.round(h * 0.55))
        
        const cw = Math.round(w * 0.35 / 4)
        setCol1(Math.round(cw * 0.2))
        setCol2(Math.round(cw * 1.2))
        setCol3(Math.round(cw * 2.2))
        setCol4(Math.round(cw * 3.2))
        
        setOptGap(Math.round(w * 0.01))
        setStartY(Math.round(h * 0.01))
        setEndY(Math.round(h * 0.52))
        setBubbleR(Math.round(Math.min(w, h) * 0.006))
      }
      img.src = e.target!.result as string
      setImage(e.target!.result as string)
      setFile(f)
    }
    reader.readAsDataURL(f)
    setResult(null)
  }

  const scale = imgSize ? displayWidth / imgSize.w : 1

  const getRowY = (rowIndex: number) => {
    return startY + (endY - startY) * (rowIndex / (QUESTIONS_PER_COL - 1))
  }

  const getBubblePos = (ci: number, ri: number, oi: number) => {
    const absX = rectX + cols[ci] + oi * optGap
    const absY = rectY + getRowY(ri)
    return { absX, absY }
  }

  // Save current settings as preset
  const savePreset = () => {
    if (!presetName.trim()) {
      alert('Please enter a preset name')
      return
    }
    
    const preset: Preset = {
      name: presetName.trim(),
      createdAt: new Date().toISOString(),
      settings: {
        rectX, rectY, rectW, rectH,
        col1, col2, col3, col4,
        optGap, startY, endY, bubbleR
      }
    }
    
    setPresets([...presets, preset])
    setPresetName('')
    alert('Preset saved!')
  }

  // Load a preset
  const loadPreset = (preset: Preset) => {
    const s = preset.settings
    setRectX(s.rectX)
    setRectY(s.rectY)
    setRectW(s.rectW)
    setRectH(s.rectH)
    setCol1(s.col1)
    setCol2(s.col2)
    setCol3(s.col3)
    setCol4(s.col4)
    setOptGap(s.optGap)
    setStartY(s.startY)
    setEndY(s.endY)
    setBubbleR(s.bubbleR)
    setShowPresetPanel(false)
  }

  // Delete a preset
  const deletePreset = (index: number) => {
    if (confirm('Delete this preset?')) {
      setPresets(presets.filter((_, i) => i !== index))
    }
  }

  // Export preset as JSON file
  const exportPreset = (preset: Preset) => {
    const json = JSON.stringify(preset, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `omr-preset-${preset.name.replace(/\s+/g, '-').toLowerCase()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Import preset from JSON file
  const importPreset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const preset = JSON.parse(event.target!.result as string) as Preset
        if (preset.name && preset.settings) {
          setPresets([...presets, preset])
          alert('Preset imported!')
        } else {
          alert('Invalid preset file')
        }
      } catch {
        alert('Failed to parse preset file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // Export current settings as JSON (quick export without saving)
  const exportCurrentSettings = () => {
    const preset: Preset = {
      name: 'current-settings',
      createdAt: new Date().toISOString(),
      settings: {
        rectX, rectY, rectW, rectH,
        col1, col2, col3, col4,
        optGap, startY, endY, bubbleR
      }
    }
    exportPreset(preset)
  }

  // Import settings from JSON and apply immediately
  const importAndApply = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const preset = JSON.parse(event.target!.result as string) as Preset
        if (preset.settings) {
          loadPreset(preset)
          alert('Settings applied!')
        } else {
          alert('Invalid settings file')
        }
      } catch {
        alert('Failed to parse settings file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const scan = async () => {
    if (!file) return
    setProcessing(true)
    setResult(null)
    
    const settings = {
      rect: { x: rectX, y: rectY, w: rectW, h: rectH },
      cols: [col1, col2, col3, col4],
      optGap: optGap,
      startY: startY,
      endY: endY,
      bubbleR: bubbleR
    }
    
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('settings', JSON.stringify(settings))
      
      // Use appropriate API endpoint based on mode
      const endpoint = processingMode === 'js' ? '/api/omr-js' : '/api/omr'
      const res = await fetch(endpoint, { method: 'POST', body: fd })
      const data = await res.json()
      setResult(data)
    } catch (e) {
      setResult({ success: false, error: String(e) })
    } finally {
      setProcessing(false)
    }
  }

  const exportCSV = () => {
    if (!result?.data?.answers) return
    let csv = 'Q,A\n'
    Object.entries(result.data.answers).forEach(([q, a]) => csv += `${q},${a || '-'}\n`)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = 'omr.csv'
    a.click()
  }

  const reset = () => {
    setFile(null)
    setImage(null)
    setImgSize(null)
    setResult(null)
  }

  if (!image) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm p-10 border-2 border-dashed rounded-2xl bg-white text-center cursor-pointer hover:border-emerald-500 transition-colors" onClick={() => fileRef.current?.click()}>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && loadFile(e.target.files[0])} />
          <Upload className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold">Upload OMR Sheet</h3>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="bg-white border-b px-4 py-2 flex items-center justify-between sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center">
            <FileImage className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold">OMR Scanner</span>
          <span className="text-xs text-slate-500">{imgSize?.w}×{imgSize?.h}</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowPresetPanel(!showPresetPanel)}>
            <FolderOpen className="w-4 h-4 mr-1"/>Presets
          </Button>
          {result?.success && <Button size="sm" variant="outline" onClick={exportCSV}><Download className="w-4 h-4 mr-1"/>CSV</Button>}
          <Button size="sm" variant="ghost" onClick={reset}><RotateCcw className="w-4 h-4 mr-1"/>Reset</Button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Image with overlay */}
        <div className="flex-1 p-2 lg:p-4 overflow-auto flex justify-center">
          <div className="relative inline-block">
            <img ref={imgRef} src={image} alt="OMR" className="max-w-full" draggable={false} />
            
            {imgSize && (
              <div
                className="absolute border-2 border-emerald-500/80 bg-emerald-500/5 pointer-events-none"
                style={{
                  left: rectX * scale,
                  top: rectY * scale,
                  width: rectW * scale,
                  height: rectH * scale
                }}
              >
                {cols.map((_, ci) => 
                  Array.from({ length: QUESTIONS_PER_COL }, (_, ri) => 
                    Array.from({ length: OPTIONS }, (_, oi) => {
                      const { absX, absY } = getBubblePos(ci, ri, oi)
                      return (
                        <div
                          key={`${ci}-${ri}-${oi}`}
                          className="absolute rounded-full border border-blue-500/70 bg-blue-400/30"
                          style={{
                            left: (absX - rectX) * scale,
                            top: (absY - rectY) * scale,
                            width: bubbleR * 2 * scale,
                            height: bubbleR * 2 * scale,
                            transform: 'translate(-50%, -50%)'
                          }}
                        />
                      )
                    })
                  )
                )}
                <div className="absolute w-3 h-3 bg-green-500 rounded-full" style={{ left: -6, top: startY * scale, transform: 'translateY(-50%)' }} />
                <div className="absolute w-3 h-3 bg-red-500 rounded-full" style={{ left: -6, top: endY * scale, transform: 'translateY(-50%)' }} />
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="w-full lg:w-96 bg-white border-t lg:border-l p-4 overflow-y-auto max-h-[50vh] lg:max-h-[calc(100vh-60px)]">
          <div className="space-y-4">
            
            {/* Preset Panel */}
            {showPresetPanel && (
              <Card className="border-purple-200 bg-purple-50">
                <CardContent className="pt-3">
                  <h3 className="text-sm font-semibold mb-3 text-purple-700">Save/Load Presets</h3>
                  
                  {/* Save new preset */}
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      placeholder="Preset name..."
                      value={presetName}
                      onChange={e => setPresetName(e.target.value)}
                      className="flex-1 border rounded px-2 py-1 text-sm"
                    />
                    <Button size="sm" onClick={savePreset} className="bg-purple-600 hover:bg-purple-700">
                      <Save className="w-4 h-4"/>
                    </Button>
                  </div>
                  
                  {/* Quick export/import current */}
                  <div className="flex gap-2 mb-3">
                    <Button size="sm" variant="outline" onClick={exportCurrentSettings} className="flex-1">
                      <Download className="w-3 h-3 mr-1"/>Export Current
                    </Button>
                    <input ref={presetImportRef} type="file" accept=".json" className="hidden" onChange={importAndApply} />
                    <Button size="sm" variant="outline" onClick={() => presetImportRef.current?.click()} className="flex-1">
                      <Upload className="w-3 h-3 mr-1"/>Import & Apply
                    </Button>
                  </div>
                  
                  {/* Saved presets list */}
                  {presets.length > 0 && (
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      <p className="text-xs text-slate-500 mb-1">Saved Presets:</p>
                      {presets.map((preset, i) => (
                        <div key={i} className="flex items-center gap-1 bg-white rounded p-1.5 text-xs">
                          <button
                            onClick={() => loadPreset(preset)}
                            className="flex-1 text-left hover:text-purple-600 truncate"
                          >
                            {preset.name}
                          </button>
                          <button onClick={() => exportPreset(preset)} className="p-1 hover:bg-slate-100 rounded" title="Export">
                            <Download className="w-3 h-3 text-slate-400"/>
                          </button>
                          <button onClick={() => deletePreset(i)} className="p-1 hover:bg-red-100 rounded" title="Delete">
                            <Trash2 className="w-3 h-3 text-red-400"/>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Rectangle Position */}
            <div className="bg-slate-50 rounded-lg p-3">
              <h3 className="text-sm font-semibold mb-2 text-emerald-700">Selection Rectangle</h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">X <span className="font-mono text-emerald-600">{rectX}</span></label>
                  <Slider value={[rectX]} onValueChange={([v]) => setRectX(v)} min={0} max={imgSize?.w || 500} step={1} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Y <span className="font-mono text-emerald-600">{rectY}</span></label>
                  <Slider value={[rectY]} onValueChange={([v]) => setRectY(v)} min={0} max={imgSize?.h || 1000} step={1} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Width <span className="font-mono text-emerald-600">{rectW}</span></label>
                  <Slider value={[rectW]} onValueChange={([v]) => setRectW(v)} min={50} max={imgSize?.w || 500} step={1} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Height <span className="font-mono text-emerald-600">{rectH}</span></label>
                  <Slider value={[rectH]} onValueChange={([v]) => setRectH(v)} min={50} max={imgSize?.h || 1000} step={1} className="mt-1" />
                </div>
              </div>
            </div>

            {/* Column Positions */}
            <div className="bg-amber-50 rounded-lg p-3">
              <h3 className="text-sm font-semibold mb-2 text-amber-700">Column Positions</h3>
              <div className="space-y-1">
                {[ [col1, setCol1, 1], [col2, setCol2, 2], [col3, setCol3, 3], [col4, setCol4, 4] ].map(([val, set, num]) => (
                  <div key={num} className="flex items-center gap-2">
                    <span className="w-10 text-xs text-slate-600">Col {num}</span>
                    <Slider value={[val as number]} onValueChange={([v]) => (set as React.Dispatch<React.SetStateAction<number>>)(v)} min={0} max={rectW} step={1} className="flex-1" />
                    <span className="w-6 text-xs text-amber-700 font-mono text-right">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Row Calibration */}
            <div className="bg-purple-50 rounded-lg p-3">
              <h3 className="text-sm font-semibold mb-2 text-purple-700">Row Calibration</h3>
              <p className="text-xs text-slate-500 mb-2">Align first (green) and last (red) row markers.</p>
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Start Y (first) <span className="font-mono text-green-600">{startY}</span></label>
                  <Slider value={[startY]} onValueChange={([v]) => setStartY(v)} min={0} max={rectH} step={1} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">End Y (last) <span className="font-mono text-red-600">{endY}</span></label>
                  <Slider value={[endY]} onValueChange={([v]) => setEndY(v)} min={0} max={rectH} step={1} className="mt-1" />
                </div>
              </div>
            </div>

            {/* Bubble Settings */}
            <div className="bg-blue-50 rounded-lg p-3">
              <h3 className="text-sm font-semibold mb-2 text-blue-700">Bubble Settings</h3>
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Option Gap <span className="font-mono text-blue-700">{optGap}</span></label>
                  <Slider value={[optGap]} onValueChange={([v]) => setOptGap(v)} min={5} max={50} step={1} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 flex justify-between">Bubble Radius <span className="font-mono text-blue-700">{bubbleR}</span></label>
                  <Slider value={[bubbleR]} onValueChange={([v]) => setBubbleR(v)} min={3} max={25} step={1} className="mt-1" />
                </div>
              </div>
            </div>

            {/* Processing Mode Toggle */}
            <div className="bg-slate-100 rounded-lg p-3">
              <h3 className="text-sm font-semibold mb-2 text-slate-700">Processing Mode</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setProcessingMode('python')}
                  className={`flex-1 py-2 px-3 rounded text-sm font-medium transition-colors ${
                    processingMode === 'python' 
                      ? 'bg-orange-500 text-white' 
                      : 'bg-white text-slate-600 border hover:bg-slate-50'
                  }`}
                >
                  🐍 Python (Local)
                </button>
                <button
                  onClick={() => setProcessingMode('js')}
                  className={`flex-1 py-2 px-3 rounded text-sm font-medium transition-colors ${
                    processingMode === 'js' 
                      ? 'bg-yellow-500 text-white' 
                      : 'bg-white text-slate-600 border hover:bg-slate-50'
                  }`}
                >
                  ⚡ JS (Vercel)
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {processingMode === 'python' 
                  ? 'Uses Python + OpenCV (requires server)' 
                  : 'Pure JavaScript (works on Vercel)'}
              </p>
            </div>

            <Button size="lg" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-lg py-5" onClick={scan} disabled={processing}>
              {processing ? <><Loader2 className="w-5 h-5 mr-2 animate-spin"/>Scanning...</> : <><Play className="w-5 h-5 mr-2"/>SCAN</>}
            </Button>

            {result && !result.success && (
              <Card className="border-red-300 bg-red-50"><CardContent className="p-3 flex items-center gap-2"><AlertCircle className="w-4 h-4 text-red-500"/><span className="text-red-600 text-sm">{result.error}</span></CardContent></Card>
            )}

            {result?.success && (
              <>
                {/* Processor Info */}
                {result.processor && (
                  <div className={`text-xs p-2 rounded ${result.processor === 'javascript' ? 'bg-yellow-50 text-yellow-700' : 'bg-orange-50 text-orange-700'}`}>
                    ⚙️ Processed by: <strong>{result.processor === 'javascript' ? 'JavaScript' : 'Python + OpenCV'}</strong>
                    <span className="text-slate-500 ml-1">({result.processorInfo})</span>
                  </div>
                )}
                
                <Card className="border-emerald-200 bg-emerald-50"><CardContent className="pt-3">
                  <div className="flex items-center gap-2 mb-2"><CheckCircle2 className="w-4 h-4 text-emerald-500"/><span className="font-bold text-sm">Detected: {result.data.statistics.answered} answers</span></div>
                  <div className="grid grid-cols-4 gap-1 text-center text-xs">
                    <div className="bg-emerald-100 rounded p-1.5"><p className="font-bold text-emerald-600">{result.data.statistics.answered}</p><p>Answered</p></div>
                    <div className="bg-amber-100 rounded p-1.5"><p className="font-bold text-amber-600">{result.data.statistics.unanswered}</p><p>Empty</p></div>
                    <div className="bg-red-100 rounded p-1.5"><p className="font-bold text-red-600">{result.data.statistics.invalid}</p><p>Invalid</p></div>
                    <div className="bg-slate-100 rounded p-1.5"><p className="font-bold text-slate-600">{result.data.statistics.total_questions}</p><p>Total</p></div>
                  </div>
                </CardContent></Card>

                <Card><CardContent className="p-2">
                  <ScrollArea className="h-36">
                    <div className="grid grid-cols-3 gap-0.5">
                      {Array.from({ length: TOTAL }, (_, i) => {
                        const q = String(i + 1), a = result.data?.answers?.[q]
                        return (
                          <div key={q} className="flex items-center gap-0.5 p-0.5 bg-slate-50 rounded text-[10px]">
                            <span className="w-5 text-slate-400">{q}</span>
                            {[1,2,3,4].map(o => <span key={o} className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] ${a == o ? 'bg-emerald-500 text-white' : 'bg-slate-200'}`}>{o}</span>)}
                            {a === 'INVALID' && <Badge variant="destructive" className="text-[7px] h-3 px-0.5">X</Badge>}
                          </div>
                        )
                      })}
                    </div>
                  </ScrollArea>
                </CardContent></Card>

                {result.annotatedImage && (
                  <div className="rounded overflow-hidden border">
                    <p className="text-xs text-slate-500 p-1 bg-slate-100">Gray = all positions | Green = detected | Red = invalid</p>
                    <img src={result.annotatedImage} alt="Result" className="w-full"/>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
