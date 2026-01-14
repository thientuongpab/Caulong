
import React, { useState, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/** --- TYPES --- **/

interface Player { id: string; name: string; }
interface Group { id: string; players: Player[]; }
interface Match { 
  id: number; 
  groupName: string; 
  player1: string; 
  player2: string; 
  isBye: boolean; 
  round: number; 
  courtNumber?: number; 
  score1: number; 
  score2: number; 
}
enum AppStep { CATEGORY_SELECT, SETTINGS, PLAYER_ENTRY, DASHBOARD }

/** --- LOGIC SCHEDULER --- **/

function generateGroupMatches(group: Group): Match[] {
  const players = [...group.players];
  if (players.length < 2) return [];
  const hasBye = players.length % 2 !== 0;
  if (hasBye) players.push({ id: 'bye', name: 'BYE' });
  const n = players.length;
  const matches: Match[] = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const p1 = players[i];
      const p2 = players[n - 1 - i];
      matches.push({ 
        id: 0, 
        groupName: group.id, 
        player1: p1.name, 
        player2: p2.name, 
        isBye: p1.id === 'bye' || p2.id === 'bye', 
        round: r + 1,
        score1: 0,
        score2: 0
      });
    }
    players.splice(1, 0, players.pop()!);
  }
  return matches;
}

function interleaveMatches(allMatches: Record<string, Match[]>, courts: number): Match[] {
  const result: Match[] = [];
  const gids = Object.keys(allMatches);
  const max = Math.max(...Object.values(allMatches).map(m => m.length));
  for (let i = 0; i < max; i++) {
    for (const gid of gids) {
      if (allMatches[gid][i]) result.push(allMatches[gid][i]);
    }
  }
  return result
    .filter(m => !m.isBye)
    .map((m, idx) => ({ ...m, id: idx + 1, courtNumber: (idx % courts) + 1 }));
}

/** --- MAIN APP --- **/

const CATEGORIES = [
  { id: 'MD', name: 'ĐÔI NAM', icon: 'M', color: 'text-blue-600', bg: 'bg-blue-50' },
  { id: 'WD', name: 'ĐÔI NỮ', icon: 'W', color: 'text-rose-500', bg: 'bg-rose-50' },
  { id: 'XD', name: 'ĐÔI NAM NỮ', icon: 'X', color: 'text-purple-600', bg: 'bg-purple-50' },
  { id: 'MS', name: 'ĐƠN NAM', icon: 'S', color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { id: 'WS', name: 'ĐƠN NỮ', icon: 'N', color: 'text-amber-500', bg: 'bg-amber-50' },
];

const App = () => {
  const [step, setStep] = useState(AppStep.CATEGORY_SELECT);
  const [tournamentName, setTournamentName] = useState("GIẢI ĐẤU TOCHUCGIAIDAU");
  const [category, setCategory] = useState("");
  const [numGroups, setNumGroups] = useState(2);
  const [numCourts, setNumCourts] = useState(2);
  const [groups, setGroups] = useState<Group[]>([]);
  const [schedule, setSchedule] = useState<Match[]>([]);
  const [viewMode, setViewMode] = useState<'schedule' | 'ranking'>('schedule');

  useEffect(() => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    setGroups(Array.from({ length: numGroups }, (_, i) => ({ id: letters[i], players: [] })));
  }, [numGroups]);

  const addPlayer = (gid: string, name: string) => {
    if (!name.trim()) return;
    setGroups(prev => prev.map(g => g.id === gid ? { ...g, players: [...g.players, { id: Date.now().toString(), name }] } : g));
  };

  const removePlayer = (gid: string, pid: string) => {
    setGroups(prev => prev.map(g => g.id === gid ? { ...g, players: g.players.filter(p => p.id !== pid) } : g));
  };

  const updateScore = (mid: number, s1: number, s2: number) => {
    setSchedule(prev => prev.map(m => m.id === mid ? { ...m, score1: s1, score2: s2 } : m));
  };

  const startTournament = () => {
    if (groups.some(g => g.players.length < 2)) {
      alert("Mỗi bảng cần ít nhất 2 vận động viên!");
      return;
    }
    const allMatches: Record<string, Match[]> = {};
    groups.forEach(g => { allMatches[g.id] = generateGroupMatches(g); });
    setSchedule(interleaveMatches(allMatches, numCourts));
    setStep(AppStep.DASHBOARD);
  };

  const calculateRankings = (gid: string) => {
    const group = groups.find(g => g.id === gid);
    if (!group) return [];
    
    return group.players.map(p => {
      const pMatches = schedule.filter(m => m.groupName === gid && (m.player1 === p.name || m.player2 === p.name));
      let played = 0, won = 0, lost = 0, pointsWon = 0, pointsLost = 0;
      
      pMatches.forEach(m => {
        if (m.score1 === 0 && m.score2 === 0) return;
        played++;
        const isP1 = m.player1 === p.name;
        const myScore = isP1 ? m.score1 : m.score2;
        const oppScore = isP1 ? m.score2 : m.score1;
        
        pointsWon += myScore;
        pointsLost += oppScore;
        if (myScore > oppScore) won++;
        else if (myScore < oppScore) lost++;
      });
      
      return { 
        name: p.name, 
        played, 
        won, 
        lost, 
        pointsWon, 
        pointsLost, 
        diff: pointsWon - pointsLost,
        totalPoints: won // Trong cầu lông phong trào thường tính số trận thắng
      };
    }).sort((a, b) => b.totalPoints - a.totalPoints || b.diff - a.diff);
  };

  const exportExcel = () => {
    const data = schedule.map(m => ({
      STT: m.id,
      Sân: m.courtNumber,
      Bảng: m.groupName,
      'Đối thủ 1': m.player1,
      'Đối thủ 2': m.player2,
      'Tỷ số 1': m.score1,
      'Tỷ số 2': m.score2
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Lịch thi đấu");
    XLSX.writeFile(wb, `${tournamentName}.xlsx`);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(tournamentName, 14, 20);
    doc.setFontSize(12);
    doc.text(`Nội dung: ${category}`, 14, 28);
    
    const tableData = schedule.map(m => [m.id, m.courtNumber, m.groupName, `${m.player1} vs ${m.player2}`, `${m.score1} - ${m.score2}`]);
    autoTable(doc, {
      startY: 35,
      head: [['STT', 'Sân', 'Bảng', 'Trận đấu', 'Tỷ số']],
      body: tableData,
    });
    doc.save(`${tournamentName}.pdf`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-indigo-700 text-white p-4 md:p-6 shadow-lg no-print">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setStep(AppStep.CATEGORY_SELECT)}>
            <div className="bg-white text-indigo-700 font-black px-3 py-1 rounded-lg text-2xl tracking-tighter">PAB</div>
            <h1 className="text-xl font-black uppercase tracking-tight">TOCHUCGIAIDAU</h1>
          </div>
          {step === AppStep.DASHBOARD && (
            <div className="hidden md:block text-indigo-200 text-xs font-bold uppercase tracking-widest">
              {category} | {numGroups} BẢNG | {numCourts} SÂN
            </div>
          )}
        </div>
      </header>

      <main className="flex-grow max-w-6xl w-full mx-auto p-4 md:p-8">
        {/* Step 0: Category */}
        {step === AppStep.CATEGORY_SELECT && (
          <div className="space-y-8 animate-fadeIn">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-black text-slate-800 uppercase">Chọn nội dung thi đấu</h2>
              <p className="text-slate-400 font-medium">Chọn một hạng mục để bắt đầu tạo lịch</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {CATEGORIES.map(c => (
                <button key={c.id} onClick={() => { setCategory(c.name); setStep(AppStep.SETTINGS); }}
                  className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-indigo-500 transition-all flex flex-col items-center space-y-4 group">
                  <div className={`${c.bg} ${c.color} w-16 h-16 rounded-2xl flex items-center justify-center text-3xl font-black group-hover:scale-110 transition-transform`}>
                    {c.icon}
                  </div>
                  <span className="font-bold text-slate-700 uppercase text-xs tracking-wider">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Settings */}
        {step === AppStep.SETTINGS && (
          <div className="max-w-xl mx-auto bg-white p-8 rounded-[2.5rem] shadow-xl border border-slate-100 animate-fadeIn space-y-8">
            <div className="flex justify-between items-center">
              <button onClick={() => setStep(AppStep.CATEGORY_SELECT)} className="text-slate-400 hover:text-indigo-600">← Quay lại</button>
              <h2 className="text-xl font-black text-slate-800 uppercase">Thông tin giải đấu</h2>
              <div className="w-8"></div>
            </div>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tên sự kiện</label>
                <input type="text" value={tournamentName} onChange={e => setTournamentName(e.target.value)}
                  className="w-full p-4 bg-slate-50 rounded-2xl font-bold border-2 border-transparent focus:border-indigo-600 outline-none transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Số lượng bảng</label>
                  <select value={numGroups} onChange={e => setNumGroups(Number(e.target.value))}
                    className="w-full p-4 bg-slate-50 rounded-2xl font-bold border-2 border-transparent focus:border-indigo-600 outline-none">
                    {[1,2,3,4,5,6,8].map(n => <option key={n} value={n}>{n} Bảng</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Số lượng sân</label>
                  <select value={numCourts} onChange={e => setNumCourts(Number(e.target.value))}
                    className="w-full p-4 bg-slate-50 rounded-2xl font-bold border-2 border-transparent focus:border-indigo-600 outline-none">
                    {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n} Sân</option>)}
                  </select>
                </div>
              </div>
              <button onClick={() => setStep(AppStep.PLAYER_ENTRY)}
                className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-lg hover:bg-indigo-700 shadow-lg uppercase transition-all">Tiếp tục nhập VĐV</button>
            </div>
          </div>
        )}

        {/* Step 2: Player Entry */}
        {step === AppStep.PLAYER_ENTRY && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black text-slate-800 uppercase">Danh sách vận động viên</h2>
              <button onClick={() => setStep(AppStep.SETTINGS)} className="text-indigo-600 font-bold">Cấu hình lại</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {groups.map(g => (
                <div key={g.id} className="bg-white rounded-[2rem] shadow-sm border border-slate-100 flex flex-col h-[450px] overflow-hidden">
                  <div className="p-5 bg-indigo-600 text-white font-black flex justify-between items-center">
                    <span>BẢNG {g.id}</span>
                    <span className="text-[10px] bg-black/20 px-3 py-1 rounded-full uppercase">{g.players.length} VĐV</span>
                  </div>
                  <div className="flex-grow p-4 overflow-y-auto space-y-2 scrollbar-hide">
                    {g.players.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-slate-300 text-xs font-medium uppercase italic">Trống</div>
                    ) : (
                      g.players.map(p => (
                        <div key={p.id} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-transparent hover:border-indigo-200 transition-all group">
                          <span className="font-bold text-slate-700">{p.name}</span>
                          <button onClick={() => removePlayer(g.id, p.id)} className="text-rose-300 hover:text-rose-600 transition-colors opacity-0 group-hover:opacity-100">×</button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="p-4 bg-slate-50 border-t">
                    <input type="text" 
                      onKeyDown={e => { if(e.key === 'Enter') { addPlayer(g.id, e.currentTarget.value); e.currentTarget.value = ''; } }}
                      placeholder="Nhập tên VĐV..." 
                      className="w-full p-4 rounded-xl border-2 border-transparent focus:border-indigo-600 outline-none font-bold text-sm" />
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center py-10">
              <button onClick={startTournament}
                className="px-16 py-6 bg-indigo-600 text-white rounded-[2.5rem] font-black text-2xl hover:bg-indigo-700 shadow-2xl uppercase transition-all active:scale-95">Tạo lịch ngay</button>
            </div>
          </div>
        )}

        {/* Step 3: Dashboard */}
        {step === AppStep.DASHBOARD && (
          <div className="space-y-6 animate-fadeIn">
            {/* Control Bar */}
            <div className="flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-[2rem] shadow-sm border border-slate-100 no-print gap-4">
              <div className="flex bg-slate-100 p-1 rounded-2xl w-full md:w-auto">
                <button onClick={() => setViewMode('schedule')} 
                  className={`flex-1 md:flex-none px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${viewMode === 'schedule' ? 'bg-white text-indigo-700 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Lịch đấu</button>
                <button onClick={() => setViewMode('ranking')} 
                  className={`flex-1 md:flex-none px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${viewMode === 'ranking' ? 'bg-white text-indigo-700 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Xếp hạng</button>
              </div>
              <div className="flex items-center space-x-2 w-full md:w-auto">
                <button onClick={exportExcel} className="flex-1 md:flex-none px-5 py-3 bg-emerald-600 text-white rounded-xl font-bold text-xs uppercase hover:bg-emerald-700 transition-all">Excel</button>
                <button onClick={exportPDF} className="flex-1 md:flex-none px-5 py-3 bg-rose-600 text-white rounded-xl font-bold text-xs uppercase hover:bg-rose-700 transition-all">PDF</button>
                <button onClick={() => window.print()} className="flex-1 md:flex-none px-5 py-3 bg-slate-800 text-white rounded-xl font-bold text-xs uppercase hover:bg-black transition-all">In</button>
              </div>
            </div>

            {/* View: Schedule */}
            {viewMode === 'schedule' ? (
              <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-slate-100">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="p-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">STT</th>
                        <th className="p-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Vị trí</th>
                        <th className="p-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Bảng</th>
                        <th className="p-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Trận đấu</th>
                        <th className="p-6 font-black text-[10px] text-slate-400 uppercase tracking-widest text-center">Tỷ số</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {schedule.map(m => (
                        <tr key={m.id} className="hover:bg-indigo-50/30 transition-colors">
                          <td className="p-6 font-black text-slate-300 text-sm">#{m.id}</td>
                          <td className="p-6"><span className="bg-emerald-50 text-emerald-600 font-black text-[10px] px-3 py-1 rounded-lg uppercase tracking-wider">SÂN {m.courtNumber}</span></td>
                          <td className="p-6"><span className="bg-slate-100 text-slate-500 font-black text-[10px] px-3 py-1 rounded-lg uppercase">Bảng {m.groupName}</span></td>
                          <td className="p-6">
                            <div className="flex items-center space-x-3 text-sm md:text-base">
                              <span className="font-bold text-slate-700">{m.player1}</span>
                              <span className="text-slate-300 font-black italic">vs</span>
                              <span className="font-bold text-slate-700">{m.player2}</span>
                            </div>
                          </td>
                          <td className="p-6">
                            <div className="flex justify-center items-center space-x-2 no-print">
                              <input type="number" value={m.score1 || ''} 
                                onChange={e => updateScore(m.id, Number(e.target.value), m.score2)}
                                className="w-12 h-10 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-xl text-center font-black text-lg outline-none" placeholder="0" />
                              <span className="font-black text-slate-200">-</span>
                              <input type="number" value={m.score2 || ''} 
                                onChange={e => updateScore(m.id, m.score1, Number(e.target.value))}
                                className="w-12 h-10 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-xl text-center font-black text-lg outline-none" placeholder="0" />
                            </div>
                            <div className="print-only hidden text-center font-black text-xl">
                              {m.score1} - {m.score2}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* View: Ranking */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {groups.map(g => (
                  <div key={g.id} className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-slate-100">
                    <div className="p-6 bg-indigo-700 text-white font-black flex justify-between items-center">
                      <span className="uppercase tracking-tight">XẾP HẠNG BẢNG {g.id}</span>
                    </div>
                    <table className="w-full text-left text-xs md:text-sm">
                      <thead className="bg-slate-50 border-b">
                        <tr>
                          <th className="p-4 font-black text-slate-400 uppercase text-[9px]">VĐV</th>
                          <th className="p-4 font-black text-slate-400 uppercase text-[9px] text-center">Trận</th>
                          <th className="p-4 font-black text-slate-400 uppercase text-[9px] text-center">Thắng</th>
                          <th className="p-4 font-black text-slate-400 uppercase text-[9px] text-center">H.Số</th>
                          <th className="p-4 font-black text-slate-400 uppercase text-[9px] text-center text-indigo-600">Điểm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {calculateRankings(g.id).map((r, idx) => (
                          <tr key={r.name} className={idx === 0 ? 'bg-amber-50/50' : ''}>
                            <td className="p-4 font-bold text-slate-700">
                              <div className="flex items-center space-x-2">
                                <span className="text-slate-300 w-4">{idx + 1}.</span>
                                <span>{r.name}</span>
                                {idx === 0 && r.played > 0 && <span title="Dẫn đầu">🏆</span>}
                              </div>
                            </td>
                            <td className="p-4 text-center font-medium text-slate-400">{r.played}</td>
                            <td className="p-4 text-center font-bold text-emerald-600">{r.won}</td>
                            <td className={`p-4 text-center font-bold ${r.diff >= 0 ? 'text-slate-400' : 'text-rose-400'}`}>
                              {r.diff > 0 ? `+${r.diff}` : r.diff}
                            </td>
                            <td className="p-4 text-center font-black text-indigo-700 text-lg">{r.totalPoints}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="p-6 text-center text-slate-400 text-[10px] font-black uppercase tracking-widest no-print">
        &copy; {new Date().getFullYear()} TOCHUCGIAIDAU - PAB Badminton Management
      </footer>
    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
