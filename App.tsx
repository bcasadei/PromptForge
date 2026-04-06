
import React, { useState, useEffect, useCallback } from 'react';
import { PromptType, GenerationState, PromptResult, CameraAngle, CameraMovement, TargetModel, ViewType, RefinementContext, GeneratedPrompt } from './types';
import { generateAIPrompts, refineAIPrompts } from './services/geminiService';
import { Button } from './components/Button';
import { ResultCard } from './components/ResultCard';

const HISTORY_KEY = 'promptforge_history_v1';
const SESSION_KEY = 'promptforge_session_v1';
const MAX_HISTORY_ITEMS = 12;

const App: React.FC = () => {
  const [view, setView] = useState<ViewType>('main');
  const [idea, setIdea] = useState('');
  const [promptType, setPromptType] = useState<PromptType>(PromptType.TEXT_TO_IMAGE);
  const [targetModel, setTargetModel] = useState<TargetModel>(TargetModel.MIDJOURNEY);
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>(CameraAngle.AUTO);
  const [cameraMovement, setCameraMovement] = useState<CameraMovement>(CameraMovement.AUTO);
  const [promptCount, setPromptCount] = useState<number>(4);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [history, setHistory] = useState<PromptResult[]>([]);
  const [refinementContext, setRefinementContext] = useState<RefinementContext | null>(null);
  const [refinementInstructions, setRefinementInstructions] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [state, setState] = useState<GenerationState>({
    loading: false,
    error: null,
    results: null
  });

  // Load History and Session on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem(HISTORY_KEY);
    if (savedHistory) try { setHistory(JSON.parse(savedHistory)); } catch (e) { console.error(e); }

    const savedSession = localStorage.getItem(SESSION_KEY);
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        if (session.idea) setIdea(session.idea);
        if (session.promptType) setPromptType(session.promptType);
        if (session.targetModel) setTargetModel(session.targetModel);
        if (session.cameraAngle) setCameraAngle(session.cameraAngle);
        if (session.cameraMovement) setCameraMovement(session.cameraMovement);
        if (session.promptCount) setPromptCount(session.promptCount);
        if (session.results) setState(prev => ({ ...prev, results: session.results }));
        if (session.view) setView(session.view);
        if (session.refinementContext) setRefinementContext(session.refinementContext);
        if (session.refinementInstructions) setRefinementInstructions(session.refinementInstructions);
      } catch (e) {
        console.error('Failed to load session', e);
      }
    }
    setIsLoaded(true);
  }, []);

  const imageModels = [
    TargetModel.MIDJOURNEY, TargetModel.DALL_E_3, TargetModel.STABLE_DIFFUSION, 
    TargetModel.FLUX, TargetModel.FLUX_2_4B_EDIT, TargetModel.QWEN, 
    TargetModel.QWEN_EDIT, TargetModel.NANO_BANANA, TargetModel.Z_IMAGE
  ];
  const videoModels = [
    TargetModel.SORA, TargetModel.RUNWAY_GEN_3, TargetModel.LUMA_DREAM_MACHINE, 
    TargetModel.PIKA_LABS, TargetModel.WAN, TargetModel.LTX_2, TargetModel.VEO_3, 
    TargetModel.KANDINSKY
  ];

  useEffect(() => {
    const isImageType = promptType === PromptType.TEXT_TO_IMAGE || promptType === PromptType.IMAGE_TO_IMAGE;
    if (isImageType) {
      if (!imageModels.includes(targetModel)) setTargetModel(TargetModel.MIDJOURNEY);
    } else {
      if (!videoModels.includes(targetModel)) setTargetModel(TargetModel.RUNWAY_GEN_3);
    }
  }, [promptType]);

  // Save History
  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history, isLoaded]);

  // Save Session
  useEffect(() => {
    if (!isLoaded) return;
    const session = {
      idea,
      promptType,
      targetModel,
      cameraAngle,
      cameraMovement,
      promptCount,
      results: state.results,
      view,
      refinementContext,
      refinementInstructions
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }, [idea, promptType, targetModel, cameraAngle, cameraMovement, promptCount, state.results, view, refinementContext, refinementInstructions]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea.trim()) return;
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const result = await generateAIPrompts(idea, promptType, targetModel, promptCount, cameraAngle, cameraMovement, imagePreview || undefined);
      setState({ loading: false, error: null, results: result });
      setHistory(prev => [result, ...prev].slice(0, MAX_HISTORY_ITEMS));
    } catch (err: any) {
      setState({ loading: false, error: err.message || 'Error occurred.', results: null });
    }
  };

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinementContext) return;
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const result = await refineAIPrompts(
        refinementContext.originalPrompt.content, 
        promptType, 
        targetModel, 
        cameraAngle, 
        cameraMovement, 
        refinementInstructions,
        imagePreview || undefined
      );
      setState({ loading: false, error: null, results: result });
      // We don't necessarily update history with the refined item here if the user 
      // is going to merge it back, but let's keep it as a discrete action in history.
      setHistory(prev => [result, ...prev].slice(0, MAX_HISTORY_ITEMS));
    } catch (err: any) {
      setState({ loading: false, error: err.message || 'Refinement error occurred.', results: null });
    }
  };

  const handleApplyRefinement = () => {
    if (!refinementContext || !state.results || state.results.prompts.length === 0) return;
    
    const refinedPrompt = state.results.prompts[0];
    const originalResult = refinementContext.originalResult;
    
    // Merge the refined prompt back into the original variation set
    const updatedPrompts = originalResult.prompts.map(p => 
      p.id === refinementContext.originalPrompt.id ? { ...refinedPrompt, id: p.id } : p
    );
    
    const updatedResult: PromptResult = {
      ...originalResult,
      prompts: updatedPrompts,
      // If the model or type changed globally, update them. 
      // Note: This makes the set slightly "impure" if only one prompt was refined for a new model,
      // but usually users want consistency.
      targetModel: state.results.targetModel,
      type: state.results.type,
      angle: state.results.angle,
      movement: state.results.movement,
      timestamp: Date.now()
    };
    
    setState({ loading: false, error: null, results: updatedResult });
    setHistory(prev => [updatedResult, ...prev].slice(0, MAX_HISTORY_ITEMS));
    setView('main');
    setRefinementContext(null);
  };

  const startRefinement = (prompt: GeneratedPrompt) => {
    if (!state.results) return;
    setRefinementContext({ originalPrompt: prompt, originalResult: state.results });
    setPromptType(state.results.type);
    setTargetModel(state.results.targetModel);
    setCameraAngle(state.results.angle);
    setCameraMovement(state.results.movement);
    setRefinementInstructions('');
    // Clear results so we don't see the previous Variations while configuring refinement
    setState(prev => ({ ...prev, results: null }));
    setView('refine');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadFromHistory = (item: PromptResult) => {
    setIdea(item.idea);
    setPromptType(item.type);
    const isImageType = item.type === PromptType.TEXT_TO_IMAGE || item.type === PromptType.IMAGE_TO_IMAGE;
    setTargetModel(item.targetModel || (isImageType ? TargetModel.MIDJOURNEY : TargetModel.RUNWAY_GEN_3));
    setCameraAngle(item.angle || CameraAngle.AUTO);
    setCameraMovement(item.movement || CameraMovement.AUTO);
    setState({ loading: false, error: null, results: item });
    setView('main');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSavePrompt = (promptId: string, newContent: string) => {
    if (state.results) {
      const updatedResults = { ...state.results, prompts: state.results.prompts.map(p => p.id === promptId ? { ...p, content: newContent } : p) };
      setState(prev => ({ ...prev, results: updatedResults }));
    }
    setHistory(prev => prev.map(h => h.prompts.some(p => p.id === promptId) ? { ...h, prompts: h.prompts.map(p => p.id === promptId ? { ...p, content: newContent } : p) } : h));
  };

  const downloadPrompts = () => {
    if (!state.results) return;
    const { idea, targetModel, type, angle, movement, prompts } = state.results;
    let content = `# PromptForge AI - Export\n\n**Source:** ${idea}\n**Model:** ${targetModel}\n**Type:** ${type}\n\n`;
    prompts.forEach((p, i) => { content += `## ${i+1}. ${p.style}\n\n\`\`\`\n${p.content}\n\`\`\`\n\n_${p.explanation}_\n\n---\n\n`; });
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `Prompts_${Date.now()}.md`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const isVideoMode = promptType === PromptType.TEXT_TO_VIDEO || promptType === PromptType.IMAGE_TO_VIDEO;
  const isImageType = promptType === PromptType.TEXT_TO_IMAGE || promptType === PromptType.IMAGE_TO_IMAGE;
  const requiresImage = promptType === PromptType.IMAGE_TO_VIDEO || promptType === PromptType.IMAGE_TO_IMAGE;
  const availableModels = isImageType ? imageModels : videoModels;

  const isRefiningAndDone = view === 'refine' && state.results && state.results.prompts.length === 1;

  return (
    <div className="min-h-screen pb-20 selection:bg-indigo-500/30">
      <header className="py-12 px-4 max-w-4xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold mb-6 tracking-widest uppercase">
          Gemini-Powered Engine
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-white mb-4 tracking-tighter cursor-pointer" onClick={() => { setView('main'); setRefinementContext(null); }}>
          Prompt<span className="text-indigo-500">Forge</span>
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto font-medium">
          Elevate your AI artistry. Precision prompts for image and video creators.
        </p>
      </header>

      <main className="max-w-5xl mx-auto px-4">
        {view === 'refine' && refinementContext ? (
          <section className="glass-panel p-6 md:p-8 rounded-3xl mb-12 animate-in fade-in slide-in-from-top-4 duration-500 border-indigo-500/30">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                <button onClick={() => { setView('main'); setRefinementContext(null); }} className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                </button>
                Refine Prompt
              </h2>
              <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-400 uppercase tracking-widest border border-indigo-500/20">
                Refinement Mode
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-400 uppercase tracking-wider">Original Prompt</label>
                <div className="bg-slate-900/80 rounded-2xl p-5 border border-slate-800 text-slate-300 text-sm leading-relaxed max-h-48 overflow-y-auto">
                  {refinementContext.originalPrompt.content}
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">How should we improve it?</label>
                  <textarea
                    value={refinementInstructions}
                    onChange={(e) => setRefinementInstructions(e.target.value)}
                    placeholder="E.g., 'Make it more professional', 'Add specific technical details', 'Adjust for better lighting'..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none h-32"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">New Type</label>
                    <select value={promptType} onChange={(e) => setPromptType(e.target.value as PromptType)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none text-sm">
                      <option value={PromptType.TEXT_TO_IMAGE}>Text to Image</option>
                      <option value={PromptType.IMAGE_TO_IMAGE}>Image to Image</option>
                      <option value={PromptType.TEXT_TO_VIDEO}>Text to Video</option>
                      <option value={PromptType.IMAGE_TO_VIDEO}>Image to Video</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">New Model</label>
                    <select value={targetModel} onChange={(e) => setTargetModel(e.target.value as TargetModel)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold text-indigo-400">
                      {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">New Angle</label>
                    <select value={cameraAngle} onChange={(e) => setCameraAngle(e.target.value as CameraAngle)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                      <option value={CameraAngle.AUTO}>Automatic</option>
                      <option value={CameraAngle.EYE_LEVEL}>Eye Level</option>
                      <option value={CameraAngle.CLOSE_UP}>Close-up</option>
                      <option value={CameraAngle.WIDE_SHOT}>Wide Shot</option>
                      <option value={CameraAngle.LOW_ANGLE}>Low Angle</option>
                      <option value={CameraAngle.HIGH_ANGLE}>High Angle</option>
                      <option value={CameraAngle.BIRDS_EYE}>Bird's Eye</option>
                    </select>
                  </div>
                  {isVideoMode && (
                    <div className="animate-in fade-in slide-in-from-right-2">
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">New Movement</label>
                      <select value={cameraMovement} onChange={(e) => setCameraMovement(e.target.value as CameraMovement)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                        <option value={CameraMovement.AUTO}>Automatic</option>
                        <option value={CameraMovement.STATIC}>Static</option>
                        <option value={CameraMovement.DOLLY}>Dolly</option>
                        <option value={CameraMovement.ZOOM}>Zoom</option>
                        <option value={CameraMovement.PAN}>Pan</option>
                        <option value={CameraMovement.TILT}>Tilt</option>
                      </select>
                    </div>
                  )}
                </div>

                {requiresImage && (
                  <div className="pt-4 border-t border-slate-700/50 flex gap-6 items-center">
                    <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" id="img-up-refine" />
                    <label htmlFor="img-up-refine" className="w-24 h-24 border-2 border-dashed border-slate-700 rounded-2xl cursor-pointer hover:border-indigo-500 transition-all overflow-hidden flex items-center justify-center bg-slate-900/50">
                      {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover" /> : <svg className="h-6 w-6 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>}
                    </label>
                    <p className="text-xs text-slate-400 italic">Optional: Provide a reference image context for refinement.</p>
                  </div>
                )}

                <div className="pt-4 flex gap-4">
                  <Button variant="outline" className="flex-1 py-4" onClick={() => { setView('main'); setRefinementContext(null); }}>Cancel</Button>
                  <Button className="flex-[2] py-4 text-lg" onClick={handleRefineSubmit} isLoading={state.loading}>Update Prompt</Button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="glass-panel p-6 md:p-8 rounded-3xl mb-12 animate-in fade-in duration-500">
            <form onSubmit={handleGenerate} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Seed Idea</label>
                  <textarea
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    placeholder="E.g., 'A bioluminescent forest in the rain'..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none h-48"
                    required
                  />
                </div>
                <div className="md:col-span-2 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Generator</label>
                      <select value={promptType} onChange={(e) => setPromptType(e.target.value as PromptType)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                        <option value={PromptType.TEXT_TO_IMAGE}>Text to Image</option>
                        <option value={PromptType.IMAGE_TO_IMAGE}>Image to Image</option>
                        <option value={PromptType.TEXT_TO_VIDEO}>Text to Video</option>
                        <option value={PromptType.IMAGE_TO_VIDEO}>Image to Video</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Model</label>
                      <select value={targetModel} onChange={(e) => setTargetModel(e.target.value as TargetModel)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm font-bold text-indigo-400">
                        {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Variations</label>
                      <select value={promptCount} onChange={(e) => setPromptCount(parseInt(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                        {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Angle</label>
                      <select value={cameraAngle} onChange={(e) => setCameraAngle(e.target.value as CameraAngle)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                        <option value={CameraAngle.AUTO}>Automatic</option>
                        <option value={CameraAngle.EYE_LEVEL}>Eye Level</option>
                        <option value={CameraAngle.LOW_ANGLE}>Low Angle</option>
                        <option value={CameraAngle.BIRDS_EYE}>Bird's Eye</option>
                      </select>
                    </div>
                  </div>

                  {isVideoMode && (
                    <div className="animate-in fade-in slide-in-from-right-2">
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Movement</label>
                      <select value={cameraMovement} onChange={(e) => setCameraMovement(e.target.value as CameraMovement)} className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-sm">
                        <option value={CameraMovement.AUTO}>Automatic</option>
                        <option value={CameraMovement.STATIC}>Static</option>
                        <option value={CameraMovement.DOLLY}>Dolly</option>
                        <option value={CameraMovement.PAN}>Pan</option>
                      </select>
                    </div>
                  )}

                  <div className="pt-2">
                    <Button type="submit" className="w-full py-4 text-lg" isLoading={state.loading} disabled={state.loading || !idea.trim()}>Forge Prompts</Button>
                  </div>
                </div>
              </div>

              {(promptType === PromptType.IMAGE_TO_VIDEO || promptType === PromptType.IMAGE_TO_IMAGE) && (
                <div className="pt-4 border-t border-slate-700/50 flex gap-6 items-center">
                  <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" id="img-up" />
                  <label htmlFor="img-up" className="w-24 h-24 border-2 border-dashed border-slate-700 rounded-2xl cursor-pointer hover:border-indigo-500 transition-all overflow-hidden flex items-center justify-center bg-slate-900/50">
                    {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover" /> : <svg className="h-6 w-6 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>}
                  </label>
                  <p className="text-xs text-slate-400 italic">Reference image context will be analyzed by Gemini for consistency.</p>
                </div>
              )}
            </form>
          </section>
        )}

        {state.error && <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-4 rounded-2xl mb-8 flex gap-3"><p>{state.error}</p></div>}

        {state.results && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 mb-16">
            <div className="flex justify-between items-end border-b border-slate-700 pb-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  {isRefiningAndDone ? 'Refined Version' : (view === 'refine' ? 'Refining Prompt...' : 'Forged Variations')}
                </h2>
                <div className="flex gap-2 mt-2">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-indigo-500 text-white uppercase tracking-tighter">{state.results.targetModel}</span>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 uppercase tracking-tighter">{state.results.type}</span>
                </div>
              </div>
              <Button variant="outline" className="text-xs h-9 px-4" onClick={downloadPrompts}>Export MD</Button>
            </div>
            
            <div className={`grid grid-cols-1 gap-6 ${state.results.prompts.length > 1 ? 'md:grid-cols-2 lg:grid-cols-3' : 'max-w-2xl mx-auto'}`}>
              {state.results.prompts.map(p => (
                <div key={p.id} className="flex flex-col gap-4">
                  <ResultCard prompt={p} onSave={handleSavePrompt} onRefine={view === 'main' ? startRefinement : undefined} />
                  {isRefiningAndDone && (
                    <Button 
                      className="w-full bg-green-600 hover:bg-green-500 text-sm font-bold py-3" 
                      onClick={handleApplyRefinement}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Save & Return to Variations
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {history.length > 0 && view === 'main' && (
          <section className="mt-20 border-t border-slate-800 pt-12">
            <h2 className="text-xl font-bold text-white mb-6">Forge History</h2>
            <div className="grid grid-cols-1 gap-3">
              {history.map(h => (
                <div key={h.timestamp} className="glass-panel p-4 rounded-xl flex items-center justify-between border-slate-800 hover:border-indigo-500/30 transition-all">
                  <div className="flex-1 truncate">
                    <p className="text-slate-300 text-sm truncate font-medium">{h.idea}</p>
                    <span className="text-[10px] text-slate-500">{h.targetModel} • {new Date(h.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <Button variant="outline" className="text-[10px] h-7 px-3" onClick={() => loadFromHistory(h)}>Restore</Button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="mt-20 border-t border-slate-800 pt-8 pb-12 text-center flex flex-col items-center gap-4">
        <p className="text-slate-600 text-[10px] uppercase tracking-widest font-bold">
          Powered by Gemini 3 Flash • Built with Precision
        </p>
        <button 
          onClick={() => {
            if (confirm('This will clear all history and current session data. Continue?')) {
              localStorage.removeItem(SESSION_KEY);
              localStorage.removeItem(HISTORY_KEY);
              window.location.reload();
            }
          }}
          className="text-[9px] text-slate-700 hover:text-red-500 transition-colors uppercase tracking-widest font-bold border border-slate-800 px-3 py-1 rounded-full"
        >
          Reset All Data
        </button>
      </footer>
    </div>
  );
};

export default App;
