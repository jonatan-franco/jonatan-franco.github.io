let metricsMuscleChartInstance = null;
let metricsCorrChartInstance = null;
let metricsCircadianChartInstance = null;
let metricsMuscleMode = 'sets'; // 'sets' | 'volume'
let metricsCorrScope = 'all';   // 'all' | 'type' | 'muscle' | 'exercise'
let metricsCorrTarget = '';
let metricsPrsCollapsed = false;
let metricsPrsShowAll = false;
let metricsPrsFilterActivity = 'all';
let metricsPrsFilterMuscle = 'all';
const METRICS_PRS_DEFAULT_LIMIT = 5;

window.toggleMetricsPrsCollapse = function() {
    metricsPrsCollapsed = !metricsPrsCollapsed;
    renderMetricsView();
};

window.toggleMetricsPrsShowAll = function() {
    metricsPrsShowAll = !metricsPrsShowAll;
    renderMetricsView();
};

window.onMetricsPrsFilterChange = function() {
    const actSel = document.getElementById('metrics-prs-filter-activity');
    const musSel = document.getElementById('metrics-prs-filter-muscle');
    metricsPrsFilterActivity = actSel ? actSel.value : 'all';
    metricsPrsFilterMuscle = musSel ? musSel.value : 'all';
    metricsPrsShowAll = false;
    renderMetricsView();
};

window.clearMetricsPrsFilters = function() {
    metricsPrsFilterActivity = 'all';
    metricsPrsFilterMuscle = 'all';
    metricsPrsShowAll = false;
    const actSel = document.getElementById('metrics-prs-filter-activity');
    const musSel = document.getElementById('metrics-prs-filter-muscle');
    if (actSel) actSel.value = 'all';
    if (musSel) musSel.value = 'all';
    renderMetricsView();
};

function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16) || 139;
    const g = parseInt(clean.substring(2, 4), 16) || 92;
    const b = parseInt(clean.substring(4, 6), 16) || 246;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function populateActivityChartTargetSelect() {
    // Mantido por compatibilidade com chamadas legadas em renderAll()
}

window.setMetricsMuscleMode = function(mode) {
    metricsMuscleMode = mode === 'volume' ? 'volume' : 'sets';
    const btnSets = document.getElementById('btn-muscle-mode-sets');
    const btnVol = document.getElementById('btn-muscle-mode-volume');
    if (btnSets) {
        btnSets.className = metricsMuscleMode === 'sets'
            ? "px-3 py-1 rounded-full bg-black text-white font-semibold transition"
            : "px-3 py-1 rounded-full text-zinc-600 hover:text-black transition";
    }
    if (btnVol) {
        btnVol.className = metricsMuscleMode === 'volume'
            ? "px-3 py-1 rounded-full bg-black text-white font-semibold transition"
            : "px-3 py-1 rounded-full text-zinc-600 hover:text-black transition";
    }
    renderMetricsView();
};

window.setMetricsCorrScope = function(scope) {
    metricsCorrScope = ['all', 'type', 'muscle', 'exercise'].includes(scope) ? scope : 'all';
    ['all', 'type', 'muscle', 'exercise'].forEach(sc => {
        const btn = document.getElementById('btn-corr-scope-' + sc);
        if (btn) {
            btn.className = (sc === metricsCorrScope)
                ? "px-2.5 py-1 rounded-full bg-black text-white font-semibold transition"
                : "px-2.5 py-1 rounded-full text-zinc-600 hover:text-black transition";
        }
    });
    metricsCorrTarget = '';
    renderMetricsView();
};

window.onMetricsCorrTargetChange = function(val) {
    metricsCorrTarget = String(val || '');
    renderMetricsView();
};

function formatDateBrShort(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return '—';
    const p = isoStr.split('-');
    if (p.length !== 3) return isoStr;
    return `${p[2]}/${p[1]}`;
}

function formatCircadianAxisHour(val) {
    let h = ((val % 24) + 24) % 24;
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
}

function renderMetricsView() {
    if (typeof Chart === 'undefined' || typeof calcAdvancedAnalytics !== 'function') return;
    const data = calcAdvancedAnalytics();

    // 1. KPIs Superiores
    const kpi1rm = document.getElementById('metrics-kpi-1rm');
    const kpi1rmSub = document.getElementById('metrics-kpi-1rm-sub');
    if (kpi1rm && kpi1rmSub) {
        if (data.exercisePRs.length > 0) {
            const top = data.exercisePRs[0];
            kpi1rm.textContent = `${top.best1RM.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
            kpi1rmSub.textContent = `${top.name} (PR Carga: ${top.maxWeight.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg)`;
        } else {
            kpi1rm.textContent = 'N/A';
            kpi1rmSub.textContent = 'Registre exercícios para estimar 1RM';
        }
    }

    const kpiMuscle = document.getElementById('metrics-kpi-muscle');
    const kpiMuscleSub = document.getElementById('metrics-kpi-muscle-sub');
    if (kpiMuscle && kpiMuscleSub) {
        if (data.muscleBalance.length > 0) {
            const topM = data.muscleBalance[0];
            kpiMuscle.textContent = topM.muscle;
            kpiMuscleSub.textContent = `${topM.sets} séries • ${topM.volume.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg em 30d`;
        } else {
            kpiMuscle.textContent = 'N/A';
            kpiMuscleSub.textContent = 'Sem séries registradas nos últimos 30d';
        }
    }

    // Prepara filtro e cálculo da Correlação Sono × Carga (Geral, Tipo Upper/Lower, Grupo Muscular ou Exercício)
    const corrSelectEl = document.getElementById('metrics-corr-target-select');
    const baseCorrMeta = typeof calcSleepLoadCorrelationByScope === 'function'
        ? calcSleepLoadCorrelationByScope('all', '')
        : { availableExercises: [], availableMuscles: [] };

    if (corrSelectEl) {
        if (metricsCorrScope === 'all') {
            corrSelectEl.classList.add('hidden');
            corrSelectEl.innerHTML = '';
            metricsCorrTarget = '';
        } else {
            corrSelectEl.classList.remove('hidden');
            let options = [];
            if (metricsCorrScope === 'type') {
                options = [
                    { value: 'upper', label: 'Upper (Superior — Upper A + B)' },
                    { value: 'lower', label: 'Lower (Inferior — Lower A + B)' },
                    { value: 'fullbody', label: 'Full Body (A + B + C)' },
                    { value: 'upper_a', label: 'Treino Upper A' },
                    { value: 'lower_a', label: 'Treino Lower A' },
                    { value: 'upper_b', label: 'Treino Upper B' },
                    { value: 'lower_b', label: 'Treino Lower B' },
                    { value: 'fullbody_a', label: 'Treino Full Body A' },
                    { value: 'fullbody_b', label: 'Treino Full Body B' },
                    { value: 'fullbody_c', label: 'Treino Full Body C' }
                ];
            } else if (metricsCorrScope === 'muscle') {
                const muscles = baseCorrMeta.availableMuscles && baseCorrMeta.availableMuscles.length > 0
                    ? baseCorrMeta.availableMuscles
                    : ['Peitoral', 'Costas', 'Quadríceps', 'Posterior / Glúteos', 'Ombros', 'Bíceps', 'Tríceps', 'Panturrilhas', 'Abdômen'];
                options = muscles.map(m => ({ value: m, label: m }));
            } else if (metricsCorrScope === 'exercise') {
                const exs = baseCorrMeta.availableExercises && baseCorrMeta.availableExercises.length > 0
                    ? baseCorrMeta.availableExercises
                    : data.exercisePRs.map(e => e.name);
                options = exs.map(e => ({ value: e, label: e }));
            }

            if (options.length > 0) {
                if (!metricsCorrTarget || !options.some(o => o.value === metricsCorrTarget)) {
                    metricsCorrTarget = options[0].value;
                }
                corrSelectEl.innerHTML = options.map(o =>
                    `<option value="${o.value.replace(/"/g, '&quot;')}" ${o.value === metricsCorrTarget ? 'selected' : ''}>${o.label}</option>`
                ).join('');
            } else {
                corrSelectEl.innerHTML = `<option value="">Sem registros</option>`;
                metricsCorrTarget = '';
            }
        }
    }

    const corrFiltered = (typeof calcSleepLoadCorrelationByScope === 'function')
        ? calcSleepLoadCorrelationByScope(metricsCorrScope, metricsCorrTarget)
        : {
            correlationPoints: data.correlationPoints,
            pearsonR: data.pearsonR,
            regSlope: data.regSlope,
            regIntercept: data.regIntercept
        };

    const scopeLabelMap = {
        all: 'Geral',
        type: metricsCorrTarget === 'upper' ? 'Upper (A+B)' : metricsCorrTarget === 'lower' ? 'Lower (A+B)' : metricsCorrTarget === 'fullbody' ? 'Full Body (A+B+C)' : (metricsCorrTarget || 'Tipo').toUpperCase().replace('_', ' '),
        muscle: metricsCorrTarget || 'Grupo Muscular',
        exercise: metricsCorrTarget || 'Exercício'
    };
    const activeScopeLabel = scopeLabelMap[metricsCorrScope] || 'Geral';

    const kpiCorr = document.getElementById('metrics-kpi-corr');
    const kpiCorrSub = document.getElementById('metrics-kpi-corr-sub');
    const corrBadge = document.getElementById('metrics-corr-badge');
    if (kpiCorr && kpiCorrSub) {
        if (corrFiltered.pearsonR !== null) {
            const rStr = (corrFiltered.pearsonR >= 0 ? '+' : '') + corrFiltered.pearsonR.toFixed(2);
            kpiCorr.textContent = `r = ${rStr}`;
            const absR = Math.abs(corrFiltered.pearsonR);
            const strength = absR >= 0.6 ? 'Forte' : absR >= 0.3 ? 'Moderada' : 'Fraca / Neutra';
            const dir = corrFiltered.pearsonR > 0.1 ? 'positiva' : corrFiltered.pearsonR < -0.1 ? 'inversa' : 'estável';
            kpiCorrSub.textContent = `[${activeScopeLabel}] Relação ${strength.toLowerCase()} ${dir} (${corrFiltered.correlationPoints.length} dias c/ treino + sono)`;
            if (corrBadge) corrBadge.textContent = `r = ${rStr} (${strength})`;
        } else {
            kpiCorr.textContent = 'N/A';
            kpiCorrSub.textContent = corrFiltered.correlationPoints.length === 1
                ? `[${activeScopeLabel}] 1 dia combinado (mín. 2 dias p/ correlação)`
                : `[${activeScopeLabel}] Registre sono e treino em pelo menos 2 datas`;
            if (corrBadge) corrBadge.textContent = `r = N/A (${corrFiltered.correlationPoints.length}/2 dias)`;
        }
    }

    const kpiCirc = document.getElementById('metrics-kpi-circadian');
    const kpiCircSub = document.getElementById('metrics-kpi-circadian-sub');
    if (kpiCirc && kpiCircSub) {
        if (data.bedtimeSdMinutes !== null) {
            kpiCirc.textContent = `±${data.bedtimeSdMinutes} min`;
            const status = data.bedtimeSdMinutes <= 30 ? 'Alta consistência circadiana'
                : data.bedtimeSdMinutes <= 60 ? 'Oscilação moderada de horário'
                : 'Social Jetlag elevado (horários irregulares)';
            kpiCircSub.textContent = `${status} (Acordar: ±${data.wakeSdMinutes || 0} min)`;
        } else {
            kpiCirc.textContent = 'N/A';
            kpiCircSub.textContent = data.circadianSeries.length === 1
                ? 'Mínimo de 2 noites no Diário para calcular ±DP'
                : 'Registre horários no Diário do Sono';
        }
    }

    // 1.5 Relatório Automático do Último Mês (30 dias)
    if (typeof calcMonthlyAutoReport30d === 'function') {
        const rep = calcMonthlyAutoReport30d(data);
        window.__lastMonthlyAutoReportText = rep.copyText || '';

        const periodBadge = document.getElementById('metrics-report-period-badge');
        const repDays = document.getElementById('metrics-rep-days');
        const repFreq = document.getElementById('metrics-rep-freq');
        const repVol = document.getElementById('metrics-rep-volume');
        const repEx = document.getElementById('metrics-rep-exercises');
        const repSets = document.getElementById('metrics-rep-sets');
        const repCardio = document.getElementById('metrics-rep-cardio');
        const repCardioSub = document.getElementById('metrics-rep-cardio-sub');
        const repSleep = document.getElementById('metrics-rep-sleep');
        const repSleepSub = document.getElementById('metrics-rep-sleep-sub');
        const insightsEl = document.getElementById('metrics-auto-report-insights');

        if (periodBadge) periodBadge.textContent = rep.periodLabel;
        if (repDays) repDays.textContent = `${rep.trainingDays30d}d`;
        if (repFreq) repFreq.textContent = `~${rep.avgDaysPerWeek.toFixed(1).replace('.', ',')} d/sem`;
        if (repVol) repVol.textContent = `${rep.totalVolume30d.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg`;
        if (repEx) repEx.textContent = `${rep.distinctExercises30d} ${rep.distinctExercises30d === 1 ? 'exercício' : 'exercícios'}`;
        if (repSets) repSets.textContent = String(rep.totalSets30d);
        if (repCardio) repCardio.textContent = `${rep.totalCardioMin30d} min`;
        if (repCardioSub) {
            repCardioSub.textContent = rep.totalCardioSessions30d > 0
                ? `${rep.totalCardioSessions30d} ${rep.totalCardioSessions30d === 1 ? 'sessão' : 'sessões'}${rep.totalCardioKm30d > 0 ? ` • ${rep.totalCardioKm30d.toFixed(1).replace('.', ',')} km` : ''}`
                : '0 sessões';
        }
        if (repSleep) {
            repSleep.textContent = rep.sleepNights30d > 0
                ? (typeof formatSleepDuration === 'function' ? formatSleepDuration(rep.avgSleptH30d) : `${rep.avgSleptH30d.toFixed(1)}h`)
                : 'N/A';
        }
        if (repSleepSub) {
            repSleepSub.textContent = rep.sleepNights30d > 0
                ? `${rep.sleepNights30d} noites • ${rep.avgSleepEff30d}% efic.`
                : 'Sem registros';
        }

        if (insightsEl) {
            const toneStyles = {
                rose: 'bg-rose-50/60 border-rose-200/80 text-rose-950',
                emerald: 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950',
                amber: 'bg-amber-50/60 border-amber-200/80 text-amber-950',
                indigo: 'bg-indigo-50/60 border-indigo-200/80 text-indigo-950',
                purple: 'bg-purple-50/60 border-purple-200/80 text-purple-950',
                zinc: 'bg-zinc-50 border-zinc-200 text-zinc-800'
            };
            insightsEl.innerHTML = (rep.insights || []).map(ins => {
                const cls = toneStyles[ins.tone] || toneStyles.zinc;
                return `
                    <div class="rounded-2xl border p-3.5 flex items-start gap-3 ${cls}">
                        <span class="text-lg leading-none shrink-0 mt-0.5">${ins.icon}</span>
                        <div class="min-w-0">
                            <div class="text-xs font-bold uppercase tracking-wide opacity-80">${ins.title}</div>
                            <p class="text-xs leading-relaxed mt-0.5">${ins.text}</p>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // 2. Gráfico 1: Equilíbrio Muscular (Últimos 30d)
    const muscleCanvas = document.getElementById('metricsMuscleChart');
    const muscleEmpty = document.getElementById('metrics-muscle-empty');
    if (metricsMuscleChartInstance) {
        metricsMuscleChartInstance.destroy();
        metricsMuscleChartInstance = null;
    }
    if (muscleCanvas) {
        const hasMuscle = data.muscleBalance.length > 0;
        if (muscleEmpty) {
            muscleEmpty.classList.toggle('hidden', hasMuscle);
            muscleEmpty.classList.toggle('flex', !hasMuscle);
        }
        if (hasMuscle) {
            const labels = data.muscleBalance.map(m => m.muscle);
            const values = data.muscleBalance.map(m => metricsMuscleMode === 'volume' ? m.volume : m.sets);
            const colors = data.muscleBalance.map((_, idx) => getDistinctExerciseColor(idx));

            metricsMuscleChartInstance = new Chart(muscleCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: metricsMuscleMode === 'volume' ? 'Volume Acumulado (kg)' : 'Séries Totais (30d)',
                        data: values,
                        backgroundColor: colors,
                        borderRadius: 8,
                        barThickness: 22
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label(ctx) {
                                    const item = data.muscleBalance[ctx.dataIndex];
                                    if (!item) return '';
                                    const volFmt = item.volume.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                                    return `${item.sets} séries • ${volFmt} kg (${item.sessions} sessões)`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            min: 0,
                            grid: { color: '#f4f4f5' },
                            title: {
                                display: true,
                                text: metricsMuscleMode === 'volume' ? 'Volume Total (kg)' : 'Total de Séries Trabalhadas'
                            }
                        },
                        y: {
                            grid: { display: false }
                        }
                    }
                }
            });
        }
    }

    // 3. Gráfico 2: Correlação Sono x Performance (Scatter + Linha de Tendência)
    const corrCanvas = document.getElementById('metricsSleepLoadCorrChart');
    const corrEmpty = document.getElementById('metrics-corr-empty');
    if (metricsCorrChartInstance) {
        metricsCorrChartInstance.destroy();
        metricsCorrChartInstance = null;
    }
    if (corrCanvas) {
        const pts = corrFiltered.correlationPoints;
        const hasCorr = pts.length > 0;
        if (corrEmpty) {
            corrEmpty.classList.toggle('hidden', hasCorr);
            corrEmpty.classList.toggle('flex', !hasCorr);
        }
        if (hasCorr) {
            const scatterData = pts.map(p => ({ x: p.sleptH, y: p.volume, date: p.date, maxWeight: p.maxWeight }));
            const datasets = [{
                type: 'scatter',
                label: `Sessão (${activeScopeLabel}: Sono × Volume)`,
                data: scatterData,
                backgroundColor: '#4f46e5',
                borderColor: '#ffffff',
                borderWidth: 1.5,
                pointRadius: 6,
                pointHoverRadius: 8
            }];

            if (pts.length >= 2 && corrFiltered.regSlope !== null && corrFiltered.regIntercept !== null) {
                const xs = pts.map(p => p.sleptH);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                if (maxX > minX) {
                    const y1 = Math.max(0, corrFiltered.regIntercept + corrFiltered.regSlope * minX);
                    const y2 = Math.max(0, corrFiltered.regIntercept + corrFiltered.regSlope * maxX);
                    datasets.push({
                        type: 'line',
                        label: 'Tendência Linear',
                        data: [
                            { x: parseFloat(minX.toFixed(2)), y: parseFloat(y1.toFixed(2)) },
                            { x: parseFloat(maxX.toFixed(2)), y: parseFloat(y2.toFixed(2)) }
                        ],
                        borderColor: '#e11d48',
                        borderWidth: 2,
                        borderDash: [6, 4],
                        pointRadius: 0,
                        pointHoverRadius: 0,
                        fill: false,
                        tension: 0
                    });
                }
            }

            metricsCorrChartInstance = new Chart(corrCanvas.getContext('2d'), {
                type: 'scatter',
                data: { datasets },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { font: { size: 11 } } },
                        tooltip: {
                            filter(item) {
                                return item.datasetIndex === 0;
                            },
                            callbacks: {
                                label(ctx) {
                                    const raw = ctx.raw;
                                    if (!raw) return '';
                                    const dStr = formatDateBrShort(raw.date);
                                    const volFmt = (raw.y || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                                    return `Data ${dStr}: ${raw.x.toFixed(1)}h dormidas → Volume: ${volFmt} kg`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            type: 'linear',
                            position: 'bottom',
                            suggestedMin: 4,
                            suggestedMax: 10,
                            grid: { color: '#f4f4f5' },
                            title: { display: true, text: 'Horas Dormidas na Noite (h)' },
                            ticks: { callback: v => v + 'h' }
                        },
                        y: {
                            min: 0,
                            grid: { color: '#f4f4f5' },
                            title: { display: true, text: 'Volume Total de Carga no Dia (kg)' },
                            ticks: { callback: v => v.toLocaleString('pt-BR') + ' kg' }
                        }
                    }
                }
            });
        }
    }

    // 4. Gráfico 3: Regularidade Circadiana
    const circCanvas = document.getElementById('metricsCircadianChart');
    const circEmpty = document.getElementById('metrics-circadian-empty');
    const sleptAvgBadge = document.getElementById('metrics-circadian-slept-avg');
    const wakeAvgBadge = document.getElementById('metrics-circadian-wake-avg');

    if (sleptAvgBadge) {
        sleptAvgBadge.textContent = data.avgSleptClock
            ? `Dormir médio: ${data.avgSleptClock}${data.bedtimeSdMinutes !== null ? ` (±${data.bedtimeSdMinutes}m)` : ''}`
            : 'Dormir: —';
    }
    if (wakeAvgBadge) {
        wakeAvgBadge.textContent = data.avgWakeClock
            ? `Acordar médio: ${data.avgWakeClock}${data.wakeSdMinutes !== null ? ` (±${data.wakeSdMinutes}m)` : ''}`
            : 'Acordar: —';
    }

    if (metricsCircadianChartInstance) {
        metricsCircadianChartInstance.destroy();
        metricsCircadianChartInstance = null;
    }
    if (circCanvas) {
        const cs = data.circadianSeries;
        const hasCirc = cs.length > 0;
        if (circEmpty) {
            circEmpty.classList.toggle('hidden', hasCirc);
            circEmpty.classList.toggle('flex', !hasCirc);
        }
        if (hasCirc) {
            const xLabels = cs.map(c => c.label);
            const sleptHours = cs.map(c => c.sleptMin !== null ? parseFloat((c.sleptMin / 60).toFixed(2)) : null);
            const wakeHours = cs.map(c => c.wakeMin !== null ? parseFloat((c.wakeMin / 60).toFixed(2)) : null);
            const sleptCount = sleptHours.filter(v => v !== null).length;
            const wakeCount = wakeHours.filter(v => v !== null).length;

            metricsCircadianChartInstance = new Chart(circCanvas.getContext('2d'), {
                type: 'line',
                data: {
                    labels: xLabels,
                    datasets: [
                        {
                            label: 'Horário de Dormir',
                            data: sleptHours,
                            borderColor: '#4f46e5',
                            backgroundColor: '#4f46e5',
                            borderWidth: 2.5,
                            pointRadius: 4.5,
                            showLine: sleptCount > 1,
                            spanGaps: true,
                            tension: 0.25,
                            _rawClock: cs.map(c => c.rawSlept || '—')
                        },
                        {
                            label: 'Horário de Acordar',
                            data: wakeHours,
                            borderColor: '#9333ea',
                            backgroundColor: '#9333ea',
                            borderWidth: 2.5,
                            pointRadius: 4.5,
                            showLine: wakeCount > 1,
                            spanGaps: true,
                            tension: 0.25,
                            _rawClock: cs.map(c => c.rawWake || '—')
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: { position: 'bottom', labels: { font: { size: 11 } } },
                        tooltip: {
                            callbacks: {
                                label(ctx) {
                                    const rawArr = ctx.dataset._rawClock;
                                    const clockStr = rawArr ? rawArr[ctx.dataIndex] : formatCircadianAxisHour(ctx.parsed.y);
                                    return `${ctx.dataset.label}: ${clockStr}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: { grid: { display: false } },
                        y: {
                            grid: { color: '#f4f4f5' },
                            title: { display: true, text: 'Horário do Relógio (HH:MM)' },
                            ticks: {
                                callback: v => formatCircadianAxisHour(v)
                            }
                        }
                    }
                }
            });
        }
    }

    // 5. Tabela de Recordes Pessoais (PRs), 1RM Estimado e Progressão (Colapsável + Filtros + Ver Mais)
    const tbody = document.getElementById('metrics-prs-tbody');
    const countBadge = document.getElementById('metrics-prs-count-badge');
    const bodyWrap = document.getElementById('metrics-prs-body-wrap');
    const collapseBtn = document.getElementById('btn-metrics-prs-collapse');
    const actFilterEl = document.getElementById('metrics-prs-filter-activity');
    const musFilterEl = document.getElementById('metrics-prs-filter-muscle');
    const clearBtnEl = document.getElementById('btn-metrics-prs-clear-filters');
    const showMoreBar = document.getElementById('metrics-prs-showmore-bar');
    const showMoreBtn = document.getElementById('btn-metrics-prs-showmore');

    if (bodyWrap) {
        bodyWrap.classList.toggle('hidden', metricsPrsCollapsed);
    }
    if (collapseBtn) {
        collapseBtn.innerHTML = metricsPrsCollapsed
            ? `<i data-lucide="chevron-down" class="w-3.5 h-3.5"></i><span>Expandir</span>`
            : `<i data-lucide="chevron-up" class="w-3.5 h-3.5"></i><span>Recolher</span>`;
    }

    // Popula dinamicamente as opções de Grupo Muscular disponíveis
    if (musFilterEl) {
        const muscleSet = new Set(
            data.exercisePRs.map(e => e.muscleGroup).filter(Boolean)
        );
        const musclesSorted = Array.from(muscleSet).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const prevMus = metricsPrsFilterMuscle || 'all';
        musFilterEl.innerHTML = `<option value="all">Todos os grupos</option>` +
            musclesSorted.map(m => `<option value="${m.replace(/"/g, '&quot;')}" ${m === prevMus ? 'selected' : ''}>${m}</option>`).join('');
        if (prevMus !== 'all' && !musclesSorted.includes(prevMus)) {
            metricsPrsFilterMuscle = 'all';
            musFilterEl.value = 'all';
        }
    }
    if (actFilterEl && actFilterEl.value !== metricsPrsFilterActivity) {
        actFilterEl.value = metricsPrsFilterActivity;
    }

    const hasActivePrFilters = metricsPrsFilterActivity !== 'all' || metricsPrsFilterMuscle !== 'all';
    if (clearBtnEl) {
        clearBtnEl.classList.toggle('hidden', !hasActivePrFilters);
    }

    const filteredPRs = data.exercisePRs.filter(ex => {
        if (metricsPrsFilterMuscle !== 'all' && ex.muscleGroup !== metricsPrsFilterMuscle) {
            return false;
        }
        if (metricsPrsFilterActivity !== 'all') {
            const pids = Array.isArray(ex.planIds) ? ex.planIds : [];
            if (metricsPrsFilterActivity === 'upper') {
                const isUp = pids.includes('upper_a') || pids.includes('upper_b') || ['Peitoral', 'Costas', 'Ombros', 'Bíceps', 'Tríceps'].includes(ex.muscleGroup);
                if (!isUp) return false;
            } else if (metricsPrsFilterActivity === 'lower') {
                const isLow = pids.includes('lower_a') || pids.includes('lower_b') || ['Quadríceps', 'Posterior / Glúteos', 'Panturrilhas'].includes(ex.muscleGroup);
                if (!isLow) return false;
            } else if (metricsPrsFilterActivity === 'fullbody') {
                if (!pids.some(p => p.startsWith('fullbody_'))) return false;
            } else {
                if (!pids.includes(metricsPrsFilterActivity)) return false;
            }
        }
        return true;
    });

    const visiblePRs = metricsPrsShowAll ? filteredPRs : filteredPRs.slice(0, METRICS_PRS_DEFAULT_LIMIT);
    const hiddenCount = Math.max(0, filteredPRs.length - visiblePRs.length);

    if (countBadge) {
        if (hasActivePrFilters) {
            countBadge.textContent = `${filteredPRs.length} de ${data.exercisePRs.length} exercícios`;
        } else {
            countBadge.textContent = `${data.exercisePRs.length} ${data.exercisePRs.length === 1 ? 'exercício' : 'exercícios'}`;
        }
    }

    if (showMoreBar && showMoreBtn) {
        const needsToggle = filteredPRs.length > METRICS_PRS_DEFAULT_LIMIT;
        showMoreBar.classList.toggle('hidden', !needsToggle);
        if (needsToggle) {
            showMoreBtn.innerHTML = metricsPrsShowAll
                ? `<i data-lucide="chevron-up" class="w-3.5 h-3.5"></i><span>Ver menos (mostrar top ${METRICS_PRS_DEFAULT_LIMIT})</span>`
                : `<i data-lucide="chevron-down" class="w-3.5 h-3.5"></i><span>Ver mais (+${hiddenCount} ${hiddenCount === 1 ? 'exercício' : 'exercícios'})</span>`;
        }
    }

    if (tbody) {
        tbody.innerHTML = '';
        if (data.exercisePRs.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="py-10 px-6 text-center text-xs text-zinc-400">
                        Nenhum exercício registrado ainda. Marque seus treinos na aba <strong>Atividade Física</strong> para acompanhar seus Recordes Pessoais (PRs) e 1RM Estimado.
                    </td>
                </tr>
            `;
        } else if (filteredPRs.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="py-10 px-6 text-center text-xs text-zinc-400">
                        Nenhum exercício encontrado com os filtros selecionados. <button type="button" onclick="clearMetricsPrsFilters()" class="underline font-semibold text-zinc-700 hover:text-black ml-1">Limpar filtros</button>
                    </td>
                </tr>
            `;
        } else {
            visiblePRs.forEach(ex => {
                const firstFmt = ex.firstWeight.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                const currFmt = ex.currentWeight.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                const maxWFmt = ex.maxWeight.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                const rmFmt = ex.best1RM.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                const volFmt = ex.maxVolume.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

                let progBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-zinc-100 text-zinc-600">0.0%</span>`;
                if (ex.sessionsCount > 1) {
                    if (ex.progressionPct > 0.05) {
                        progBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">+${ex.progressionPct.toFixed(1)}%</span>`;
                    } else if (ex.progressionPct < -0.05) {
                        progBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-50 text-rose-700 border border-rose-200">${ex.progressionPct.toFixed(1)}%</span>`;
                    }
                } else if (ex.sessionsCount === 1) {
                    progBadge = `<div class="inline-flex flex-col items-center leading-tight" title="Este exercício foi registrado em apenas 1 dia até agora (carga inicial de referência). A evolução em % será calculada automaticamente a partir do 2º treino registrado.">
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold text-zinc-600 bg-zinc-100 border border-zinc-200">1º registro (Base)</span>
                        <span class="text-[10px] text-zinc-400 mt-0.5">Falta 2º treino p/ %</span>
                    </div>`;
                } else {
                    progBadge = `<div class="inline-flex flex-col items-center leading-tight" title="Exercício cadastrado ou editado no catálogo, ainda sem sessões concluídas no histórico.">
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-amber-700 bg-amber-50 border border-amber-200">Catálogo (0 treinos)</span>
                    </div>`;
                }

                const rmDisplay = ex.best1RM > 0 ? `${rmFmt} kg` : '— (informe carga)';

                tbody.innerHTML += `
                    <tr class="hover:bg-zinc-50/80 transition">
                        <td class="py-3.5 px-5 font-semibold text-zinc-900">${ex.name}</td>
                        <td class="py-3.5 px-3 text-center">
                            <span class="px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700">${ex.muscleGroup}</span>
                        </td>
                        <td class="py-3.5 px-3 text-center font-mono text-xs text-zinc-600">${ex.sessionsCount}</td>
                        <td class="py-3.5 px-3 text-center font-mono text-xs text-zinc-700">
                            ${firstFmt} kg <span class="text-zinc-400 mx-1">→</span> <strong>${currFmt} kg</strong>
                        </td>
                        <td class="py-3.5 px-3 text-center">${progBadge}</td>
                        <td class="py-3.5 px-3 text-center font-mono font-bold text-zinc-900">
                            ${maxWFmt} kg
                            <span class="block text-[10px] font-normal text-zinc-400">${formatDateBrShort(ex.maxWeightDate)}</span>
                        </td>
                        <td class="py-3.5 px-3 text-center font-mono font-bold text-amber-700 bg-amber-50/40">
                            ${rmDisplay}
                        </td>
                        <td class="py-3.5 px-5 text-right font-mono text-xs font-semibold text-zinc-800">
                            ${volFmt} kg
                            <span class="block text-[10px] font-normal text-zinc-400">${formatDateBrShort(ex.maxVolumeDate)}</span>
                        </td>
                    </tr>
                `;
            });
        }
    }

    if (typeof refreshIcons === 'function') refreshIcons();
}

/* ===== Dashboard (somente leitura) ===== */
let dashSleepChartInstance = null;
let dashSleepChartMode = 'all'; // 'all' | 'slept' | 'bed' | 'eff'
let dashSleepChartPeriod = 'week'; // 'week' | '15d' | '30d' | 'all'

// Modo de interação customizado para o gráfico de sono:
// Dispara o tooltip de Média e Faixa ±DP sempre que o cursor passar em cima da faixa (mesmo entre barras),
// e mostra as barras/pontos apenas quando o cursor estiver sobre eles.
if (typeof Chart !== 'undefined' && Chart.Interaction && Chart.Interaction.modes) {
    Chart.Interaction.modes.sleepBandMode = function(chart, e, options, useFinalPosition) {
        const area = chart.chartArea;
        if (!area || e.x < area.left || e.x > area.right || e.y < area.top || e.y > area.bottom) {
            return [];
        }

        // 1. Verifica barras ou pontos de eficiência diretamente sob o cursor
        const directHits = Chart.Interaction.modes.nearest(
            chart,
            e,
            { intersect: true, axis: 'xy' },
            useFinalPosition
        ).filter(item => {
            const ds = chart.data.datasets[item.datasetIndex];
            return ds && !ds._isMeanLine && !ds._isBandLine && !ds._hideFromLegend;
        });

        // 2. Verifica se o cursor está passando em cima da faixa ±DP ou da linha tracejada de média
        const bandMeta = chart.$sleepBandMeta;
        const yScale = chart.scales && chart.scales.y;
        const xScale = chart.scales && chart.scales.x;
        const bandHits = [];

        if (bandMeta && yScale && xScale && bandMeta.mean > 0) {
            const yMeanPx = yScale.getPixelForValue(bandMeta.mean);
            let isOverBand = false;
            if (bandMeta.hasBand && bandMeta.sd > 0) {
                const yUpperPx = yScale.getPixelForValue(bandMeta.upper);
                const yLowerPx = yScale.getPixelForValue(bandMeta.lower);
                const topPx = Math.min(yUpperPx, yLowerPx) - 6;
                const botPx = Math.max(yUpperPx, yLowerPx) + 6;
                isOverBand = (e.y >= topPx && e.y <= botPx);
            } else {
                isOverBand = Math.abs(e.y - yMeanPx) <= 10;
            }

            if (isOverBand) {
                let xIdx = xScale.getValueForPixel(e.x);
                if (typeof xIdx !== 'number' || isNaN(xIdx)) xIdx = 0;
                xIdx = Math.max(0, Math.min((chart.data.labels?.length || 7) - 1, Math.round(xIdx)));

                chart.data.datasets.forEach((ds, dIdx) => {
                    if (ds._isMeanLine || ds._isBandLine) {
                        const meta = chart.getDatasetMeta(dIdx);
                        const el = meta && meta.data ? meta.data[xIdx] : null;
                        if (el) {
                            bandHits.push({ element: el, datasetIndex: dIdx, index: xIdx });
                        }
                    }
                });
            }
        }

        return [...directHits, ...bandHits];
    };
}

// Plugin para desenhar apenas a linha tracejada na legenda da Média (sem retângulo ao redor)
const sleepLegendDashPlugin = {
    id: 'sleepLegendDashPlugin',
    afterDraw(chart) {
        const legend = chart.legend;
        if (!legend || !Array.isArray(legend.legendItems) || !Array.isArray(legend.legendHitBoxes)) return;
        const ctx = chart.ctx;
        const boxWidth = (chart.options?.plugins?.legend?.labels?.boxWidth) || 36;

        legend.legendItems.forEach((item, idx) => {
            if (!item || !item._isMeanDashLegend) return;
            const hitBox = legend.legendHitBoxes[idx];
            if (!hitBox) return;

            ctx.save();
            ctx.beginPath();
            ctx.strokeStyle = item._dashColor || '#312e81';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            if (item.hidden) ctx.globalAlpha = 0.4;
            const yCenter = hitBox.top + hitBox.height / 2;
            ctx.moveTo(hitBox.left + 2, yCenter);
            ctx.lineTo(hitBox.left + boxWidth - 2, yCenter);
            ctx.stroke();
            ctx.restore();
        });
    }
};

window.setDashSleepChartMode = function(mode) {
    dashSleepChartMode = mode;
    ['all', 'slept', 'bed', 'eff'].forEach(m => {
        const btn = document.getElementById('sleep-mode-btn-' + m);
        if (btn) {
            btn.className = m === mode
                ? "px-3 py-1.5 rounded-full bg-black text-white font-semibold shadow-xs transition"
                : "px-3 py-1.5 rounded-full text-zinc-600 hover:text-black transition";
        }
    });
    renderDashboardCharts();
};

window.setDashSleepChartPeriod = function(period) {
    dashSleepChartPeriod = period;
    ['week', '15d', '30d', 'all'].forEach(p => {
        const btn = document.getElementById('sleep-period-btn-' + p);
        if (btn) {
            btn.className = p === period
                ? "px-3 py-1.5 rounded-full bg-black text-white font-semibold shadow-xs transition"
                : "px-3 py-1.5 rounded-full text-zinc-600 hover:text-black transition";
        }
    });
    renderDashboardCharts();
};

function getSleepChartData(period) {
    if (period === 'week' || !period) {
        const s = calcSleepWeekSeries();
        const xLabels = weekDays.map(d => d.shortName);
        const weekActive = typeof s.weekActiveDays === 'number' ? s.weekActiveDays : s.activeDays;
        const wMeanSlept = typeof s.weekMeanSlept === 'number' ? s.weekMeanSlept : s.meanSlept;
        const wSdSlept = typeof s.weekSdSlept === 'number' ? s.weekSdSlept : s.sdSlept;
        const wMeanBed = typeof s.weekMeanBed === 'number' ? s.weekMeanBed : s.meanBed;
        const wSdBed = typeof s.weekSdBed === 'number' ? s.weekSdBed : s.sdBed;
        const wMeanEff = typeof s.weekMeanEff === 'number' ? s.weekMeanEff : s.meanDailyEfficiency;
        const wSdEff = typeof s.weekSdEff === 'number' ? s.weekSdEff : s.sdDailyEff;

        return {
            xLabels,
            slept: s.slept,
            bed: s.bed,
            eff: s.eff,
            activeDays: weekActive,
            meanSlept: wMeanSlept,
            sdSlept: wSdSlept,
            meanBed: wMeanBed,
            sdBed: wSdBed,
            meanEff: wMeanEff,
            sdEff: wSdEff,
            source: s.source
        };
    }

    const today = new Date();
    const todayIso = (typeof getLocalISODate === 'function') ? getLocalISODate() : formatLocalISO(today);

    let dateList = [];
    if (period === '15d' || period === '30d') {
        const count = period === '15d' ? 15 : 30;
        for (let i = count - 1; i >= 0; i--) {
            const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i, 12, 0, 0);
            dateList.push(formatLocalISO(d));
        }
    } else if (period === 'all') {
        const allKeys = Object.keys(sleepJournal || {}).filter(k => {
            const e = sleepJournal[k];
            return e && e.bed && e.bed !== '—';
        });
        weekDays.forEach(d => { if (!isFutureDay(d.index)) allKeys.push(d.iso); });
        allKeys.sort();

        if (allKeys.length === 0) {
            dateList = weekDays.map(d => d.iso);
        } else {
            const firstIso = allKeys[0];
            const [y, m, d] = firstIso.split('-').map(Number);
            let cur = new Date(y, m - 1, d, 12, 0, 0);
            const [ty, tm, td] = todayIso.split('-').map(Number);
            const end = new Date(ty, tm - 1, td, 12, 0, 0);

            const diffDays = Math.round((end - cur) / 86400000);
            if (diffDays < 6) {
                cur.setDate(end.getDate() - 6);
            }

            while (cur <= end) {
                dateList.push(formatLocalISO(cur));
                cur.setDate(cur.getDate() + 1);
            }
        }
    }

    const xLabels = dateList.map(iso => {
        const parts = iso.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
    });

    const slept = [];
    const bed = [];
    const eff = [];
    let sumSlept = 0, sumBed = 0, sumDailyEff = 0, validEffDays = 0, activeDays = 0;

    dateList.forEach(iso => {
        let entry = (sleepJournal && sleepJournal[iso]) ? calcSleepJournalEntry(sleepJournal[iso]) : null;
        let sH = (entry && entry.sleptH > 0) ? entry.sleptH : 0;
        let bH = (entry && entry.bedH > 0) ? entry.bedH : 0;

        if (sH === 0 && bH === 0) {
            const wIdx = weekDays.findIndex(d => d.iso === iso);
            if (wIdx !== -1) {
                const sleepHabit = typeof habits !== 'undefined' && Array.isArray(habits) ? habits.find(h => h.category === 'sono') : null;
                if (sleepHabit) {
                    sH = sleepHabit.dailyHours ? (sleepHabit.dailyHours[wIdx] || 0) : 0;
                    bH = sleepHabit.bedtimeHours ? (sleepHabit.bedtimeHours[wIdx] || 0) : sH;
                }
            }
        }

        slept.push(sH);
        bed.push(bH);

        const dayEff = bH > 0 ? (sH / bH) * 100 : (sH > 0 ? 100 : 0);
        eff.push(dayEff);

        if (sH > 0 || bH > 0) {
            activeDays++;
            sumSlept += sH;
            sumBed += bH;
            if (bH > 0) {
                sumDailyEff += dayEff;
                validEffDays++;
            }
        }
    });

    const meanSlept = activeDays > 0 ? sumSlept / activeDays : 0;
    const meanBed = activeDays > 0 ? sumBed / activeDays : 0;
    const meanEff = validEffDays > 0 ? sumDailyEff / validEffDays : 0;

    let varSlept = 0, varBed = 0, varEff = 0;
    if (activeDays > 0) {
        for (let i = 0; i < dateList.length; i++) {
            if (slept[i] > 0 || bed[i] > 0) {
                varSlept += Math.pow(slept[i] - meanSlept, 2);
                varBed += Math.pow(bed[i] - meanBed, 2);
            }
            if (bed[i] > 0) {
                varEff += Math.pow(eff[i] - meanEff, 2);
            }
        }
        varSlept = varSlept / activeDays;
        varBed = varBed / activeDays;
        varEff = validEffDays > 0 ? varEff / validEffDays : 0;
    }

    const sdSlept = Math.sqrt(varSlept);
    const sdBed = Math.sqrt(varBed);
    const sdEff = Math.sqrt(varEff);

    return {
        xLabels,
        slept,
        bed,
        eff,
        activeDays,
        meanSlept,
        sdSlept,
        meanBed,
        sdBed,
        meanEff,
        sdEff,
        source: 'journal'
    };
}

function renderDashboardCharts() {
    if (typeof Chart === 'undefined') return;

    const sleepCanvas = document.getElementById('dashSleepChart');
    if (!sleepCanvas) return;

    const s = getSleepChartData(dashSleepChartPeriod);
    const xLabels = s.xLabels;
    const N = xLabels.length;

    const weekActive = s.activeDays;
    const wMeanSlept = s.meanSlept;
    const wSdSlept = s.sdSlept;
    const wMeanBed = s.meanBed;
    const wSdBed = s.sdBed;
    const wMeanEff = s.meanEff;
    const wSdEff = s.sdEff;

    const empty = document.getElementById('dash-sleep-empty');
    if (empty) {
        empty.classList.toggle('hidden', weekActive > 0);
        empty.classList.toggle('flex', weekActive === 0);
        const periodText = dashSleepChartPeriod === 'week' ? 'nesta semana'
            : dashSleepChartPeriod === '15d' ? 'nos últimos 15 dias'
            : dashSleepChartPeriod === '30d' ? 'nos últimos 30 dias'
            : 'no período selecionado';
        empty.innerHTML = `Sem registros de sono ${periodText}.<br>Adicione registros no Diário do Sono na aba Gestão do Sono.`;
    }

    const src = document.getElementById('dash-sleep-source');
    if (src) {
        const periodLabel = dashSleepChartPeriod === 'week' ? 'semana corrente'
            : dashSleepChartPeriod === '15d' ? 'últimos 15 dias'
            : dashSleepChartPeriod === '30d' ? 'últimos 30 dias'
            : 'todo o período registrado';
        src.textContent = `Horas por noite e eficiência (%) • ${periodLabel} • fonte: Diário do Sono.`;
    }

    const toNull = arr => arr.map(v => v > 0 ? parseFloat(v.toFixed(2)) : null);

    if (dashSleepChartInstance) {
        dashSleepChartInstance.destroy();
        dashSleepChartInstance = null;
    }

    if (weekActive === 0) {
        if (typeof renderDashLoadEvolutionChart === 'function') renderDashLoadEvolutionChart();
        return;
    }

    let datasets = [];
    let scales = {};
    let bandMeta = null;
    const hasSleepSdBand = weekActive >= 2 && wSdSlept > 0;
    const barRadius = N > 15 ? 4 : 6;

    if (dashSleepChartMode === 'slept') {
        const meanLine = Array(N).fill(weekActive > 0 ? parseFloat(wMeanSlept.toFixed(2)) : null);
        const meanLabel = `Média (μ=${wMeanSlept.toFixed(1)}h)`;
        const upperVal = parseFloat((wMeanSlept + wSdSlept).toFixed(2));
        const lowerVal = parseFloat(Math.max(0, wMeanSlept - wSdSlept).toFixed(2));
        bandMeta = { mean: wMeanSlept, sd: wSdSlept, upper: upperVal, lower: lowerVal, hasBand: hasSleepSdBand, unit: 'h' };

        datasets = [
            { type: 'bar', label: `Tempo Dormido (h)`, data: toNull(s.slept), backgroundColor: '#6366f1', borderRadius: barRadius, order: 2 },
            { type: 'line', label: meanLabel, data: meanLine, borderColor: '#312e81', borderWidth: 2, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 0, _isMeanLine: true, _meanColor: '#312e81', _meanText: `${wMeanSlept.toFixed(1)}h` }
        ];

        if (hasSleepSdBand) {
            const plusSdLine = Array(N).fill(upperVal);
            const minusSdLine = Array(N).fill(lowerVal);
            datasets.push(
                { type: 'line', label: `_upper_dp`, data: plusSdLine, borderColor: 'rgba(99, 102, 241, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 1, _hideFromLegend: true },
                { type: 'line', label: `Faixa ±DP (±${wSdSlept.toFixed(2)}h)`, data: minusSdLine, borderColor: 'rgba(99, 102, 241, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: '-1', backgroundColor: 'rgba(99, 102, 241, 0.14)', order: 1, _isBandLine: true, _bandTooltip: `Faixa ±DP: ±${wSdSlept.toFixed(2)}h (${lowerVal.toFixed(2)}h a ${upperVal.toFixed(2)}h)` }
            );
        }

        scales = {
            x: { grid: { display: false } },
            y: { min: 0, suggestedMax: Math.max(10, wMeanSlept + wSdSlept + 1), grid: { color: '#f4f4f5' }, title: { display: true, text: 'Horas dormidas (h)' } }
        };
    } else if (dashSleepChartMode === 'bed') {
        const hasBedSdBand = weekActive >= 2 && wSdBed > 0;
        const meanLine = Array(N).fill(weekActive > 0 ? parseFloat(wMeanBed.toFixed(2)) : null);
        const meanLabel = `Média Cama (μ=${wMeanBed.toFixed(1)}h)`;
        const upperVal = parseFloat((wMeanBed + wSdBed).toFixed(2));
        const lowerVal = parseFloat(Math.max(0, wMeanBed - wSdBed).toFixed(2));
        bandMeta = { mean: wMeanBed, sd: wSdBed, upper: upperVal, lower: lowerVal, hasBand: hasBedSdBand, unit: 'h' };

        datasets = [
            { type: 'bar', label: `Tempo de Cama (h)`, data: toNull(s.bed), backgroundColor: '#818cf8', borderRadius: barRadius, order: 2 },
            { type: 'line', label: meanLabel, data: meanLine, borderColor: '#312e81', borderWidth: 2, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 0, _isMeanLine: true, _meanColor: '#312e81', _meanText: `${wMeanBed.toFixed(1)}h` }
        ];

        if (hasBedSdBand) {
            const plusSdLine = Array(N).fill(upperVal);
            const minusSdLine = Array(N).fill(lowerVal);
            datasets.push(
                { type: 'line', label: `_upper_dp`, data: plusSdLine, borderColor: 'rgba(129, 140, 248, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 1, _hideFromLegend: true },
                { type: 'line', label: `Faixa ±DP (±${wSdBed.toFixed(2)}h)`, data: minusSdLine, borderColor: 'rgba(129, 140, 248, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: '-1', backgroundColor: 'rgba(129, 140, 248, 0.14)', order: 1, _isBandLine: true, _bandTooltip: `Faixa ±DP: ±${wSdBed.toFixed(2)}h (${lowerVal.toFixed(2)}h a ${upperVal.toFixed(2)}h)` }
            );
        }

        scales = {
            x: { grid: { display: false } },
            y: { min: 0, suggestedMax: Math.max(10, wMeanBed + wSdBed + 1), grid: { color: '#f4f4f5' }, title: { display: true, text: 'Tempo de cama (h)' } }
        };
    } else if (dashSleepChartMode === 'eff') {
        const hasEffSdBand = weekActive >= 2 && wSdEff > 0;
        const meanLine = Array(N).fill(weekActive > 0 ? parseFloat(wMeanEff.toFixed(1)) : null);
        const meanLabel = `Média Eficiência (μ=${wMeanEff.toFixed(1)}%)`;
        const upperVal = parseFloat(Math.min(100, wMeanEff + wSdEff).toFixed(1));
        const lowerVal = parseFloat(Math.max(0, wMeanEff - wSdEff).toFixed(1));
        bandMeta = { mean: wMeanEff, sd: wSdEff, upper: upperVal, lower: lowerVal, hasBand: hasEffSdBand, unit: '%' };

        datasets = [
            { type: 'bar', label: `Eficiência (%)`, data: toNull(s.eff).map(v => v === null ? null : Math.round(v)), backgroundColor: '#a855f7', borderRadius: barRadius, order: 2 },
            { type: 'line', label: meanLabel, data: meanLine, borderColor: '#6b21a8', borderWidth: 2, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 0, _isMeanLine: true, _meanColor: '#6b21a8', _meanText: `${wMeanEff.toFixed(1)}%` }
        ];

        if (hasEffSdBand) {
            const plusSdLine = Array(N).fill(upperVal);
            const minusSdLine = Array(N).fill(lowerVal);
            datasets.push(
                { type: 'line', label: `_upper_dp`, data: plusSdLine, borderColor: 'rgba(168, 85, 247, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: false, order: 1, _hideFromLegend: true },
                { type: 'line', label: `Faixa ±DP (±${wSdEff.toFixed(1)}%)`, data: minusSdLine, borderColor: 'rgba(168, 85, 247, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: '-1', backgroundColor: 'rgba(168, 85, 247, 0.14)', order: 1, _isBandLine: true, _bandTooltip: `Faixa ±DP: ±${wSdEff.toFixed(1)}% (${lowerVal.toFixed(1)}% a ${upperVal.toFixed(1)}%)` }
            );
        }

        scales = {
            x: { grid: { display: false } },
            y: { min: 0, max: 100, grid: { color: '#f4f4f5' }, title: { display: true, text: 'Eficiência (%)' }, ticks: { callback: v => v + '%' } }
        };
    } else {
        // Modo 'all': Cama vs Dormido com Eficiência e faixa ±DP
        const meanLine = Array(N).fill(weekActive > 0 ? parseFloat(wMeanSlept.toFixed(2)) : null);
        const meanLabel = `Média Sono (μ=${wMeanSlept.toFixed(1)}h)`;
        const upperVal = parseFloat((wMeanSlept + wSdSlept).toFixed(2));
        const lowerVal = parseFloat(Math.max(0, wMeanSlept - wSdSlept).toFixed(2));
        bandMeta = { mean: wMeanSlept, sd: wSdSlept, upper: upperVal, lower: lowerVal, hasBand: hasSleepSdBand, unit: 'h' };

        datasets = [
            { type: 'line', label: 'Eficiência (%)', data: toNull(s.eff).map(v => v === null ? null : Math.round(v)), borderColor: '#a855f7', backgroundColor: '#a855f7', borderWidth: 2.5, pointRadius: N > 15 ? 2.5 : 4, tension: 0.35, spanGaps: true, yAxisID: 'y1', order: 0 },
            { type: 'line', label: meanLabel, data: meanLine, borderColor: '#312e81', borderWidth: 2, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 0, fill: false, yAxisID: 'y', order: 1, _isMeanLine: true, _meanColor: '#312e81', _meanText: `${wMeanSlept.toFixed(1)}h` }
        ];

        if (hasSleepSdBand) {
            const plusSdLine = Array(N).fill(upperVal);
            const minusSdLine = Array(N).fill(lowerVal);
            datasets.push(
                { type: 'line', label: `_upper_dp`, data: plusSdLine, borderColor: 'rgba(99, 102, 241, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: false, yAxisID: 'y', order: 1, _hideFromLegend: true },
                { type: 'line', label: `Faixa ±DP (±${wSdSlept.toFixed(2)}h)`, data: minusSdLine, borderColor: 'rgba(99, 102, 241, 0.45)', borderWidth: 1, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 0, fill: '-1', backgroundColor: 'rgba(99, 102, 241, 0.14)', yAxisID: 'y', order: 1, _isBandLine: true, _bandTooltip: `Faixa ±DP: ±${wSdSlept.toFixed(2)}h (${lowerVal.toFixed(2)}h a ${upperVal.toFixed(2)}h)` }
            );
        }

        datasets.push(
            { type: 'bar', label: 'Tempo de cama (h)', data: toNull(s.bed), backgroundColor: '#c7d2fe', borderRadius: barRadius, yAxisID: 'y', order: 2 },
            { type: 'bar', label: 'Tempo dormido (h)', data: toNull(s.slept), backgroundColor: '#6366f1', borderRadius: barRadius, yAxisID: 'y', order: 2 }
        );

        scales = {
            x: { grid: { display: false } },
            y: { position: 'left', min: 0, suggestedMax: Math.max(10, wMeanBed + 1), grid: { color: '#f4f4f5' }, title: { display: true, text: 'Horas (h)' } },
            y1: { position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Eficiência (%)' }, ticks: { callback: v => v + '%' } }
        };
    }

    const interactionMode = (Chart.Interaction && Chart.Interaction.modes && Chart.Interaction.modes.sleepBandMode)
        ? 'sleepBandMode'
        : 'index';

    const config = {
        type: 'bar',
        data: { labels: xLabels, datasets },
        plugins: [sleepLegendDashPlugin],
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            animations: { colors: false, x: false, y: false },
            transitions: { active: { animation: { duration: 0 } } },
            interaction: { mode: interactionMode, intersect: false },
            hover: { mode: interactionMode, intersect: false },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: { size: 11 },
                        boxWidth: 36,
                        generateLabels(chart) {
                            const baseLabels = Chart.defaults.plugins.legend.labels.generateLabels(chart);
                            return baseLabels
                                .filter(item => {
                                    const ds = chart.data.datasets[item.datasetIndex];
                                    return ds && !ds._hideFromLegend;
                                })
                                .map(item => {
                                    const ds = chart.data.datasets[item.datasetIndex];
                                    if (ds && ds._isMeanLine) {
                                        return {
                                            ...item,
                                            fillStyle: 'rgba(0,0,0,0)',
                                            strokeStyle: 'rgba(0,0,0,0)',
                                            lineWidth: 0,
                                            _isMeanDashLegend: true,
                                            _dashColor: ds._meanColor || ds.borderColor || '#312e81'
                                        };
                                    }
                                    if (ds && ds._isBandLine) {
                                        return {
                                            ...item,
                                            fillStyle: ds.backgroundColor || 'rgba(99, 102, 241, 0.22)',
                                            strokeStyle: ds.borderColor || 'rgba(99, 102, 241, 0.55)',
                                            lineWidth: 1,
                                            lineDash: [3, 3]
                                        };
                                    }
                                    return item;
                                });
                        }
                    }
                },
                tooltip: {
                    filter(tooltipItem) {
                        const ds = tooltipItem.dataset;
                        return ds && !ds._hideFromLegend;
                    },
                    callbacks: {
                        label(context) {
                            const ds = context.dataset;
                            if (!ds) return '';
                            if (ds._isMeanLine) {
                                return `${ds.label}`;
                            }
                            if (ds._isBandLine) {
                                return ds._bandTooltip || ds.label;
                            }
                            const val = context.parsed.y;
                            if (val === null || val === undefined) return '';
                            if (ds.label && ds.label.includes('%')) {
                                return `${ds.label}: ${val}%`;
                            }
                            return `${ds.label}: ${val}h`;
                        }
                    }
                }
            },
            scales
        }
    };

    dashSleepChartInstance = new Chart(sleepCanvas.getContext('2d'), config);
    dashSleepChartInstance.$sleepBandMeta = bandMeta;

    renderDashLoadEvolutionChart();
}

/* ===== Gráfico de Evolução de Volume de Carga (Últimos 30 dias) ===== */
let dashLoadChartInstance = null;
let dashLoadZoomChartInstance = null;
let dashLoadChartScope = 'group'; // 'group' | 'exercise'

function getDistinctExerciseColor(idx) {
    if (Array.isArray(PALETTE) && idx >= 0 && idx < PALETTE.length) {
        return PALETTE[idx];
    }
    // Gera cores fortes e distintas por ângulo áureo caso ultrapasse o tamanho da paleta
    const hue = Math.round((idx * 137.508) % 360);
    const sat = 78;
    const light = 45;
    const s = sat / 100;
    const l = light / 100;
    const k = n => (n + hue / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const toHex = x => Math.round(255 * x).toString(16).padStart(2, '0');
    return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function syncLoadScopeButtons(scope) {
    ['btn-load-scope-group', 'btn-load-zoom-scope-group'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.className = scope === 'group'
                ? "px-3 py-1.5 rounded-full bg-black text-white font-semibold shadow-xs transition"
                : "px-3 py-1.5 rounded-full text-zinc-600 hover:text-black transition";
        }
    });
    ['btn-load-scope-exercise', 'btn-load-zoom-scope-exercise'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.className = scope === 'exercise'
                ? "px-3 py-1.5 rounded-full bg-black text-white font-semibold shadow-xs transition"
                : "px-3 py-1.5 rounded-full text-zinc-600 hover:text-black transition";
        }
    });
}

window.setDashLoadChartScope = function(scope) {
    dashLoadChartScope = scope;
    syncLoadScopeButtons(scope);
    const evo = calcLoadEvolution30d();
    populateDashLoadChartSelect(evo, true);
    renderDashLoadEvolutionChart(evo);
    renderDashLoadZoomChart(evo);
};

window.setDashLoadZoomScope = function(scope) {
    window.setDashLoadChartScope(scope);
};

window.onDashLoadZoomTargetChange = function(val) {
    const mainSel = document.getElementById('dash-load-chart-target');
    if (mainSel) mainSel.value = val;
    const evo = calcLoadEvolution30d();
    renderDashLoadEvolutionChart(evo);
    renderDashLoadZoomChart(evo);
};

function populateDashLoadChartSelect(evoData, forceReset) {
    const evo = evoData || calcLoadEvolution30d();
    ['dash-load-chart-target', 'dash-load-zoom-target'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const prev = forceReset ? '' : sel.value;
        sel.innerHTML = '';

        if (dashLoadChartScope === 'group') {
            sel.innerHTML += `<option value="all">📊 Todos os Grupos (ABCD / Full Body)</option>`;
            sel.innerHTML += `<option value="upper_a">🏋️ Upper A</option>`;
            sel.innerHTML += `<option value="lower_a">🦵 Lower A</option>`;
            sel.innerHTML += `<option value="upper_b">🏋️ Upper B</option>`;
            sel.innerHTML += `<option value="lower_b">🦵 Lower B</option>`;
            sel.innerHTML += `<option value="fullbody_a">⚡ Full Body A</option>`;
            sel.innerHTML += `<option value="fullbody_b">⚡ Full Body B</option>`;
            sel.innerHTML += `<option value="fullbody_c">⚡ Full Body C</option>`;
        } else {
            if (evo.exercises.length === 0) {
                sel.innerHTML += `<option value="none">Sem exercícios registrados</option>`;
            } else {
                sel.innerHTML += `<option value="all">📊 Todos os Exercícios Registrados (${evo.exercises.length})</option>`;
                evo.exercises.forEach(ex => {
                    sel.innerHTML += `<option value="${ex.name}">💪 ${ex.name}</option>`;
                });
            }
        }

        if (prev && Array.from(sel.options).some(o => o.value === prev)) {
            sel.value = prev;
        }
    });
}

function buildLoadDatasetItem(label, seriesObj, color, isSingleView, extraOpts = {}) {
    const dataArr = seriesObj.volumeSeries.map(v => v !== null && v !== undefined ? parseFloat(v.toFixed(2)) : null);
    const nonNullCount = dataArr.filter(v => v !== null).length;
    const baseRadius = extraOpts.pointRadius !== undefined ? extraOpts.pointRadius : (isSingleView ? 5.5 : 5);
    const hoverRadius = extraOpts.pointHoverRadius !== undefined ? extraOpts.pointHoverRadius : (isSingleView ? 7.5 : 7);
    return {
        type: 'line',
        label,
        data: dataArr,
        borderColor: color,
        backgroundColor: isSingleView ? hexToRgba(color, 0.16) : color,
        pointBackgroundColor: color,
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        borderWidth: extraOpts.borderWidth !== undefined ? extraOpts.borderWidth : (isSingleView ? 3 : 2.5),
        borderDash: extraOpts.borderDash || [],
        pointRadius: baseRadius,
        pointHoverRadius: hoverRadius,
        pointHitRadius: 5,
        showLine: nonNullCount > 1,
        tension: 0.25,
        spanGaps: true,
        fill: isSingleView && nonNullCount > 1,
        order: extraOpts.order !== undefined ? extraOpts.order : 1,
        _weightSeries: seriesObj.weightSeries,
        _groupId: seriesObj.id || null
    };
}

function buildLoadEvolutionChartConfig(evo, targetVal) {
    const xLabels = evo.days.map(d => d.label);
    const datasets = [];

    if (dashLoadChartScope === 'group') {
        if (targetVal === 'all' || !evo.groups[targetVal]) {
            // Exibe os grupos de treino (ABCD e Full Body com dados), sem Volume Total
            const specificGroups = ['upper_a', 'lower_a', 'upper_b', 'lower_b', 'fullbody_a', 'fullbody_b', 'fullbody_c'];
            specificGroups.forEach(gk => {
                const g = evo.groups[gk];
                if (!g) return;
                if (gk.startsWith('fullbody_') && !g.volumeSeries.some(v => v !== null && v > 0)) return;
                datasets.push(buildLoadDatasetItem(g.label, g, g.color, false, {
                    order: 1,
                    pointRadius: 5.5,
                    pointHoverRadius: 7.5
                }));
            });
        } else {
            const g = evo.groups[targetVal];
            if (g) {
                datasets.push(buildLoadDatasetItem(`${g.label} — Volume (kg)`, g, g.color, true));
            }
        }
    } else {
        if (targetVal === 'all') {
            evo.exercises.forEach((ex, idx) => {
                const color = getDistinctExerciseColor(idx);
                datasets.push(buildLoadDatasetItem(ex.name, ex, color, false));
            });
        } else {
            const exIdx = evo.exercises.findIndex(e => e.name === targetVal);
            const ex = exIdx >= 0 ? evo.exercises[exIdx] : evo.exercises[0];
            if (ex) {
                const color = getDistinctExerciseColor(exIdx >= 0 ? exIdx : 0);
                datasets.push(buildLoadDatasetItem(`${ex.name} — Volume (kg)`, ex, color, true));
            }
        }
    }

    return {
        type: 'line',
        data: { labels: xLabels, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            animations: { colors: false, x: false, y: false },
            transitions: { active: { animation: { duration: 0 } } },
            interaction: { mode: 'nearest', axis: 'xy', intersect: true },
            hover: { mode: 'nearest', axis: 'xy', intersect: true },
            plugins: {
                legend: { position: 'bottom', labels: { font: { size: 11 }, usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    // Garante que apenas o único ponto real sob o mouse seja exibido (priorizando o grupo específico sobre o total_all)
                    filter(tooltipItem, index) {
                        return index === 0;
                    },
                    callbacks: {
                        label(context) {
                            const vol = context.parsed.y;
                            if (vol === null || vol === undefined) return '';
                            const ws = context.dataset._weightSeries;
                            const w = ws ? ws[context.dataIndex] : null;
                            const volFmt = vol.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                            if (w !== null && w !== undefined && w > 0) {
                                const wFmt = w.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                return `${context.dataset.label}: ${volFmt} kg (Carga: ${wFmt} kg)`;
                            }
                            return `${context.dataset.label}: ${volFmt} kg`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { maxRotation: 45, minRotation: 0, font: { size: 10 } },
                    title: { display: true, text: 'Últimos 30 dias' }
                },
                y: {
                    min: 0,
                    grid: { color: '#f4f4f5' },
                    title: { display: true, text: 'Volume de Carga (kg)' },
                    ticks: { callback: v => v.toLocaleString('pt-BR') + ' kg' }
                }
            }
        }
    };
}

window.renderDashLoadEvolutionChart = function(evoData) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById('dashLoadEvolutionChart');
    if (!canvas) return;

    const evo = evoData || calcLoadEvolution30d();
    const sel = document.getElementById('dash-load-chart-target');
    if (sel && sel.options.length === 0) {
        populateDashLoadChartSelect(evo, false);
    }

    const zoomSel = document.getElementById('dash-load-zoom-target');
    if (sel && zoomSel && zoomSel.options.length > 0) {
        zoomSel.value = sel.value;
    }

    const empty = document.getElementById('dash-load-empty');
    if (empty) {
        empty.classList.toggle('hidden', evo.hasAnyLog);
        empty.classList.toggle('flex', !evo.hasAnyLog);
    }

    if (dashLoadChartInstance) {
        dashLoadChartInstance.destroy();
        dashLoadChartInstance = null;
    }

    if (!evo.hasAnyLog) return;

    const targetVal = sel ? sel.value : 'all';
    dashLoadChartInstance = new Chart(canvas.getContext('2d'), buildLoadEvolutionChartConfig(evo, targetVal));
};

function renderDashLoadZoomChart(evoData) {
    if (typeof Chart === 'undefined') return;
    const modal = document.getElementById('dash-load-zoom-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    const canvas = document.getElementById('dashLoadZoomChart');
    if (!canvas) return;

    const evo = evoData || calcLoadEvolution30d();
    if (dashLoadZoomChartInstance) {
        dashLoadZoomChartInstance.destroy();
        dashLoadZoomChartInstance = null;
    }
    if (!evo.hasAnyLog) return;

    const sel = document.getElementById('dash-load-zoom-target') || document.getElementById('dash-load-chart-target');
    const targetVal = sel ? sel.value : 'all';
    dashLoadZoomChartInstance = new Chart(canvas.getContext('2d'), buildLoadEvolutionChartConfig(evo, targetVal));
}

let isLoadZoomSwipeInitialized = false;
let loadZoomTouchStartY = 0;
let loadZoomTouchStartX = 0;
let loadZoomTouchCurrentY = 0;
let loadZoomIsDragging = false;

function initLoadZoomSwipeToDismiss() {
    if (isLoadZoomSwipeInitialized) return;
    const modal = document.getElementById('dash-load-zoom-modal');
    const card = document.getElementById('dash-load-zoom-card');
    if (!modal || !card) return;
    isLoadZoomSwipeInitialized = true;

    card.addEventListener('touchstart', function(e) {
        if (!e.touches || e.touches.length !== 1) return;
        const target = e.target;
        // Evita interceptar interações em selects ou botões
        if (target && (target.tagName === 'SELECT' || target.tagName === 'OPTION')) {
            loadZoomIsDragging = false;
            return;
        }
        loadZoomTouchStartY = e.touches[0].clientY;
        loadZoomTouchStartX = e.touches[0].clientX;
        loadZoomTouchCurrentY = loadZoomTouchStartY;
        loadZoomIsDragging = true;
        card.style.transition = 'none';
    }, { passive: true });

    card.addEventListener('touchmove', function(e) {
        if (!loadZoomIsDragging || !e.touches || e.touches.length !== 1) return;
        const curY = e.touches[0].clientY;
        const curX = e.touches[0].clientX;
        const dy = curY - loadZoomTouchStartY;
        const dx = Math.abs(curX - loadZoomTouchStartX);

        // Apenas arraste predominantemente vertical para baixo
        if (dy > 8 && dy > dx * 1.15) {
            loadZoomTouchCurrentY = curY;
            if (e.cancelable) e.preventDefault();
            const dampedY = Math.min(340, dy * 0.85);
            const opacity = Math.max(0.25, 1 - (dy / 380));
            card.style.transform = `translateY(${dampedY}px)`;
            card.style.opacity = String(opacity);
        } else if (dy <= 0) {
            loadZoomTouchCurrentY = loadZoomTouchStartY;
            card.style.transform = '';
            card.style.opacity = '';
        }
    }, { passive: false });

    const finishSwipe = function() {
        if (!loadZoomIsDragging) return;
        loadZoomIsDragging = false;
        const dy = loadZoomTouchCurrentY - loadZoomTouchStartY;
        card.style.transition = 'transform 0.2s ease-out, opacity 0.2s ease-out';

        if (dy > 75) {
            card.style.transform = 'translateY(100%)';
            card.style.opacity = '0';
            setTimeout(() => {
                card.style.transform = '';
                card.style.opacity = '';
                closeLoadChartZoomModal();
            }, 160);
        } else {
            card.style.transform = '';
            card.style.opacity = '';
        }
        loadZoomTouchStartY = 0;
        loadZoomTouchCurrentY = 0;
    };

    card.addEventListener('touchend', finishSwipe, { passive: true });
    card.addEventListener('touchcancel', finishSwipe, { passive: true });
}

window.openLoadChartZoomModal = function() {
    const modal = document.getElementById('dash-load-zoom-modal');
    if (!modal) return;
    initLoadZoomSwipeToDismiss();
    const card = document.getElementById('dash-load-zoom-card');
    if (card) {
        card.style.transform = '';
        card.style.opacity = '';
    }
    const evo = calcLoadEvolution30d();
    populateDashLoadChartSelect(evo, false);
    const mainSel = document.getElementById('dash-load-chart-target');
    const zoomSel = document.getElementById('dash-load-zoom-target');
    if (mainSel && zoomSel) zoomSel.value = mainSel.value;
    syncLoadScopeButtons(dashLoadChartScope);

    const zoomBtn = document.getElementById('btn-load-chart-zoom');
    if (zoomBtn) {
        zoomBtn.classList.remove('bg-white', 'text-zinc-900', 'border-zinc-200');
        zoomBtn.classList.add('bg-black', 'text-white', 'border-black');
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    renderDashLoadZoomChart(evo);
};

window.closeLoadChartZoomModal = function() {
    const modal = document.getElementById('dash-load-zoom-modal');
    if (!modal) return;
    const card = document.getElementById('dash-load-zoom-card');
    if (card) {
        card.style.transform = '';
        card.style.opacity = '';
    }
    modal.classList.add('hidden');
    modal.classList.remove('flex');

    const zoomBtn = document.getElementById('btn-load-chart-zoom');
    if (zoomBtn) {
        zoomBtn.classList.remove('bg-black', 'text-white', 'border-black');
        zoomBtn.classList.add('bg-white', 'text-zinc-900', 'border-zinc-200');
    }

    if (dashLoadZoomChartInstance) {
        dashLoadZoomChartInstance.destroy();
        dashLoadZoomChartInstance = null;
    }
};
window.copyMetricsAutoReport = function() {
    const txt = window.__lastMonthlyAutoReportText || '';
    if (!txt) return;
    const btn = document.getElementById('btn-copy-monthly-report');
    const done = () => {
        if (btn) {
            const orig = btn.innerHTML;
            btn.innerHTML = '<span>✓ Copiado!</span>';
            setTimeout(() => { btn.innerHTML = orig; if (typeof refreshIcons === 'function') refreshIcons(); }, 1800);
        }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done).catch(() => {
            window.prompt('Copie o resumo mensal:', txt);
        });
    } else {
        window.prompt('Copie o resumo mensal:', txt);
    }
};
