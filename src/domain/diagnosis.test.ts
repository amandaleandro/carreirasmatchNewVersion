import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnosis';
const base = { hasGoal:true, hasResume:true, targetRoles:['Product Manager'] };
it('prioriza direção quando a maioria das candidaturas é ruim', () => { const d=diagnose({...base, funnel:{opportunities:60,applications:50,responses:0,screenings:0,interviews:0,finals:0,offers:0}, applications:Array.from({length:10},()=>({company:'A',role:'x',status:'rejected',quality:20,stage:'application'}))}); expect(d.observedBottleneck).toBe('direction'); });
it('retorna dados insuficientes para amostra pequena', () => { const d=diagnose({...base, funnel:{opportunities:2,applications:2,responses:null,screenings:null,interviews:null,finals:null,offers:null}, applications:[]}); expect(d.observedBottleneck).toBe('insufficient'); });
it('prioriza entrevista quando há entrevistas sem avanço', () => { const d=diagnose({...base, funnel:{opportunities:10,applications:10,responses:5,screenings:5,interviews:4,finals:0,offers:0}, applications:Array.from({length:5},()=>({company:'A',role:'x',status:'interview',quality:80,stage:'interview'}))}); expect(d.observedBottleneck).toBe('interview'); });
