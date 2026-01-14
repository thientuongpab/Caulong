
import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { AppStep, Group, Match } from './types';
import { generateGroupMatches, interleaveMatches } from './utils/scheduler';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface StandingRow {
  playerName: string;
  matchesPlayed: number;
  pointsWon: number;
  pointsLost: number;
  totalPoints: number;
}

const ManIcon = () => (
  <g>
    <circle cx="8" cy="5" r="2.5" />
    <path d="M4 8.5h8v6h-1.5v7h-3v-7h-3.5z" />
    <path d="M12 6l3-3 2 2-2 2" stroke="currentColor" strokeWidth="1.2" fill="none" />
    <ellipse cx="16.5" cy="1.5" rx="1.5" ry="2" stroke="currentColor" strokeWidth="1" fill="none" />
  </g>
);

const WomanIcon = () => (
  <g>
    <circle cx="8" cy="5" r="2.5" />
    <path d="M8 8.5l-3.5 8h7l-3.5-8z M6.5 16.5v5h3v-5" />
    <path d="M12 6l3-3 2 2-2 2" stroke="currentColor" strokeWidth="1.2" fill="none" />
    <ellipse cx="16.5" cy="1.5" rx="1.5" ry="2" stroke="currentColor" strokeWidth="1" fill="none" />
  </g>
);

const CATEGORIES = [
  { id: 'MD', name: 'ĐÔI NAM', color: 'text-blue-600', bgColor: 'bg-blue-50', hoverBg: 'group-hover:bg-blue-600', renderIcon: () => (<svg className="w-16 h-16" viewBox="0 0 24 24" fill="currentColor"><g transform="translate(0, 2) scale(0.7)"><ManIcon /></g><g transform="translate(7, 4) scale(0.7)"><ManIcon /></g></svg>) },
  { id: 'WD', name: 'ĐÔI NỮ', color: 'text-rose-500', bgColor: 'bg-rose-50', hoverBg: 'group-hover:bg-rose-500', renderIcon: () => (<svg className="w-16 h-16" viewBox="0 0 24 24" fill="currentColor"><g transform="translate(0, 2) scale(0.7)"><WomanIcon /></g><g transform="translate(7, 4) scale(0.7)"><WomanIcon /></g></svg>) },
  { id: 'XD', name: 'ĐÔI NAM NỮ', color: 'text-purple-600', bgColor: 'bg-purple-50', hoverBg: 'group-hover:bg-purple-600', renderIcon: () => (<svg className="w-16 h-16" viewBox="0 0 24 24" fill="currentColor"><g transform="translate(0, 2) scale(0.7)"><ManIcon /></g><g transform="translate(7, 4) scale(0.7)"><WomanIcon /></g></svg>) },
  { id: 'MS', name: 'ĐƠN NAM', color: 'text-emerald-600', bgColor: 'bg-emerald-50', hoverBg: 'group-hover:bg-emerald-600', renderIcon: () => (<svg className="w-16 h-16" viewBox="0 0 24 24" fill="currentColor"><g transform="translate(3, 2) scale(0.9)"><ManIcon /></g></svg>) },
  { id: 'WS', name: 'ĐƠN NỮ', color: 'text-amber-500', bgColor: 'bg-amber-50', hoverBg: 'group-hover:bg-amber-500', renderIcon: () => (<svg className="w-16 h-16" viewBox="0 0 24 24" fill="currentColor"><g transform="translate(3, 2) scale(0.9)"><WomanIcon /></g></svg>) },
];

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.CATEGORY_SELECT);
  const [tournamentName, setTournamentName] = useState<string>("TOCHUCGIAIDAU");
  const [category, setCategory] = useState<string>("");
  const [numGroups, setNumGroups] = useState<number>(2);
  const [numCourts, setNumCourts] = useState<number>(2);
  const [groups, setGroups] = useState<Group[]>([]);
  const [finalSchedule, setFinalSchedule] = useState<Match[]>([]);
  const [viewMode, setViewMode] = useState<'schedule' | 'standings'>('schedule');

  useEffect(() => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const initialGroups = Array.from({ length: numGroups }, (_, i) => ({ id: alphabet[i], players: [] }));
    setGroups(initialGroups);
  }, [numGroups]);

  const selectCategory = (catName: string) => { setCategory(catName); setCurrentStep(AppStep.GROUP_SELECT); };

  const handleAddPlayer = (groupId: string, playerName: string) => {
    if (!playerName.trim()) return;
    setGroups(prev => prev.map(g => {
      if (g.id === groupId) {
        if (g.players.some(p => p.name.toLowerCase() === playerName.trim().toLowerCase())) { alert("Người chơi đã tồn tại!"); return g; }
        return { ...g, players: [...g.players, { id: Date.now().toString() + Math.random(), name: playerName.trim() }] };
      }
      return g;
    }));
  };

  const handleRemovePlayer = (groupId: string, playerId: string) => {
    setGroups(prev => prev.map(g => (g.id === groupId ? { ...g, players: g.players.filter(p => p.id !== playerId) } : g)));
  };

  const updateScore = (matchId: number, playerIndex: 1 | 2, score: string) => {
    const numericScore = parseInt(score) || 0;
    setFinalSchedule(prev => prev.map(m => (m.id === matchId ? { ...m, [playerIndex === 1 ? 'score1' : 'score2']: numericScore } : m)));
  };

  const calculateStandings = (groupId: string): StandingRow[] => {
    const group = groups.find(g => g.id === groupId);
    if (!group) return [];
    const groupMatches = finalSchedule.filter(m => m.groupName === groupId);
    return group.players.map(player => {
      let matchesPlayed = 0, pointsWon = 0, pointsLost = 0, totalPoints = 0;
      groupMatches.forEach(m => {
        const s1 = m.score1 || 0, s2 = m.score2 || 0;
        const hasResult = s1 >= 31 || s2 >= 31;
        if (m.player1 === player.name) {
          if (hasResult) matchesPlayed++;
          pointsWon += s1; pointsLost += s2;
          if (s1 >= 31) totalPoints += 1;
        } else if (m.player2 === player.name) {
          if (hasResult) matchesPlayed++;
          pointsWon += s2; pointsLost += s1;
          if (s2 >= 31) totalPoints += 1;
        }
      });
      return { playerName: player.name, matchesPlayed, pointsWon, pointsLost, totalPoints };
    }).sort((a, b) => b.totalPoints !== a.totalPoints ? b.totalPoints - a.totalPoints : (b.pointsWon - b.pointsLost) - (a.pointsWon - a.pointsLost));
  };

  const generateTournament = async () => {
    const invalidGroup = groups.find(g => g.players.length < 2);
    if (invalidGroup) { alert(`Bảng ${invalidGroup.id} cần ít nhất 2 VĐV.`); return; }
    const allGroupMatches: Record<string, Match[]> = {};
    groups.forEach(g => { allGroupMatches[g.id] = generateGroupMatches(g); });
    const interleaved = interleaveMatches(allGroupMatches);
    setFinalSchedule(interleaved.map((m, i) => ({ ...m, courtNumber: (i % numCourts) + 1, score1: 0, score2: 0 })));
    setCurrentStep(AppStep.SCHEDULE_VIEW);
    setViewMode('schedule');
  };

  const exportToExcel = () => {
    const data = finalSchedule.map(m => ({
      'STT': m.id,
      'Sân': m.courtNumber,
      'Bảng': m.groupName,
      'VĐV 1': m.player1,
      'VĐV 2': m.player2,
      'Tỷ số 1': m.score1,
      'Tỷ số 2': m.score2
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Lịch thi đấu");
    XLSX.writeFile(wb, `${tournamentName}_LichDau.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text(`TOCHUCGIAIDAU - ${tournamentName}`, 14, 15);
    doc.text(`Nội dung: ${category}`, 14, 25);
    
    const tableData = finalSchedule.map(m => [
      m.id,
      `Sân ${m.courtNumber}`,
      `Bảng ${m.groupName}`,
      `${m.player1} vs ${m.player2}`,
      `${m.score1 || 0} - ${m.score2 || 0}`
    ]);

    autoTable(doc, {
      head: [['STT', 'Sân', 'Bảng', 'Trận đấu', 'Kết quả']],
      body: tableData,
      startY: 30,
    });
    
    doc.save(`${tournamentName}_LichDau.pdf`);
  };

  return (
    <Layout>
      {/* STEP 0: CATEGORY SELECT */}
      {currentStep === AppStep.CATEGORY_SELECT && (
        <div className="max-w-4xl mx-auto py-6 md:py-10 animate-fadeIn">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {CATEGORIES.map((cat) => (
              <button key={cat.id} onClick={() => selectCategory(cat.name)} className="group relative bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 hover:border-indigo-500 hover:shadow-2xl transition-all duration-300 flex flex-col items-center justify-center space-y-4 overflow-hidden h-56 md:h-64">
                <div className={`absolute top-0 right-0 w-24 h-24 ${cat.bgColor} rounded-bl-full -mr-12 -mt-12 group-hover:w-full group-hover:h-full group-hover:rounded-none transition-all duration-500 opacity-30`}></div>
                <div className={`${cat.bgColor} ${cat.color} p-6 rounded-3xl ${cat.hoverBg} group-hover:text-white transition-all duration-300 z-10 flex items-center justify-center shadow-inner`}>
                  {cat.renderIcon()}
                </div>
                <span className="text-lg md:text-xl font-black text-slate-800 group-hover:text-indigo-900 transition-colors z-10 uppercase text-center tracking-tight">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STEP 1: GROUP SELECT */}
      {currentStep === AppStep.GROUP_SELECT && (
        <div className="bg-white rounded-[2.5rem] shadow-xl p-6 md:p-12 max-w-2xl mx-auto animate-fadeIn border border-slate-50">
          <div className="flex items-center justify-between mb-10">
            <button onClick={() => setCurrentStep(AppStep.CATEGORY_SELECT)} className="p-3 rounded-xl bg-slate-50 text-slate-400 hover:text-indigo-600 transition-colors"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg></button>
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Cài đặt giải đấu</h2>
            <div className="w-12"></div>
          </div>
          <div className="space-y-8 mb-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center block">Số lượng bảng</label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3, 4, 5, 6].map(n => <button key={n} onClick={() => setNumGroups(n)} className={`h-12 rounded-xl border-2 font-black transition-all ${numGroups === n ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}>{n}</button>)}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center block">Số lượng sân</label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3, 4, 5, 6].map(n => <button key={n} onClick={() => setNumCourts(n)} className={`h-12 rounded-xl border-2 font-black transition-all ${numCourts === n ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}>{n}</button>)}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Tên sự kiện / Giải đấu</label>
              <input type="text" value={tournamentName} onChange={(e) => setTournamentName(e.target.value)} className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white outline-none font-bold transition-all text-lg" />
            </div>
          </div>
          <button onClick={() => setCurrentStep(AppStep.PLAYER_ENTRY)} className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xl hover:bg-indigo-700 shadow-xl active:scale-95 transition-all uppercase tracking-tight">Bắt đầu nhập danh sách</button>
        </div>
      )}

      {/* PLAYER ENTRY */}
      {currentStep === AppStep.PLAYER_ENTRY && (
        <div className="space-y-8 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Danh sách vận động viên</h2>
            <button onClick={() => setCurrentStep(AppStep.GROUP_SELECT)} className="text-indigo-600 font-black text-xs uppercase tracking-widest hover:underline">← Quay lại</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {groups.map((group) => <GroupCard key={group.id} group={group} onAddPlayer={(name) => handleAddPlayer(group.id, name)} onRemovePlayer={(playerId) => handleRemovePlayer(group.id, playerId)} />)}
          </div>
          <div className="text-center pt-8">
            <button onClick={generateTournament} className="px-16 py-5 bg-indigo-600 text-white rounded-[2rem] font-black text-xl hover:bg-indigo-700 shadow-2xl transition-all uppercase tracking-tight active:scale-95">Tạo lịch thi đấu ngay</button>
          </div>
        </div>
      )}

      {currentStep === AppStep.SCHEDULE_VIEW && (
        <div className="space-y-8 animate-fadeIn">
          <div className="flex flex-col md:flex-row items-center justify-between bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 no-print gap-4">
            <div className="flex space-x-2">
              <button onClick={() => setViewMode('schedule')} className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${viewMode === 'schedule' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}>Lịch đấu</button>
              <button onClick={() => setViewMode('standings')} className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${viewMode === 'standings' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}>Xếp hạng</button>
            </div>
            <div className="flex items-center space-x-2">
              <button onClick={exportToExcel} title="Xuất Excel" className="bg-emerald-600 text-white p-3 rounded-xl shadow-md hover:bg-emerald-700 transition-all flex items-center space-x-2 px-4">
                 <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M15.8,20H14L12,16.6L10,20H8.2L11.1,15.5L8.2,11H10L12,14.4L14,11H15.8L12.9,15.5L15.8,20M13,9V3.5L18.5,9H13Z" /></svg>
                 <span className="hidden sm:inline font-bold text-xs uppercase tracking-widest">Excel</span>
              </button>
              <button onClick={exportToPDF} title="Xuất PDF" className="bg-rose-600 text-white p-3 rounded-xl shadow-md hover:bg-rose-700 transition-all flex items-center space-x-2 px-4">
                 <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19,3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M19,19H5V5H19V19M11,7H13V9H11V7M11,11H13V13H11V11M11,15H13V17H11V15Z" /></svg>
                 <span className="hidden sm:inline font-bold text-xs uppercase tracking-widest">PDF</span>
              </button>
              <button onClick={() => window.print()} className="bg-slate-800 text-white p-3 rounded-xl shadow-md hover:bg-black transition-all flex items-center space-x-2 px-4">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                <span className="hidden sm:inline font-bold text-xs uppercase tracking-widest">In</span>
              </button>
            </div>
          </div>
          
          {viewMode === 'schedule' ? (
            <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-slate-100">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-4 md:px-8 py-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">STT</th>
                      <th className="px-4 md:px-8 py-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Sân</th>
                      <th className="px-4 md:px-8 py-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Bảng</th>
                      <th className="px-4 md:px-8 py-6 font-black text-[10px] text-slate-400 uppercase tracking-widest">Trận đấu</th>
                      <th className="px-4 md:px-8 py-6 font-black text-[10px] text-slate-400 uppercase tracking-widest text-center">Tỷ số</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {finalSchedule.map((m) => (
                      <tr key={m.id} className="hover:bg-indigo-50/20 transition-colors">
                        <td className="px-4 md:px-8 py-6 font-black text-slate-300">#{m.id}</td>
                        <td className="px-4 md:px-8 py-6"><span className="text-emerald-600 font-black text-xs">SÂN {m.courtNumber}</span></td>
                        <td className="px-4 md:px-8 py-6"><span className={`px-3 py-1 rounded-lg text-white font-black text-[10px] ${getGroupColor(m.groupName)}`}>BẢNG {m.groupName}</span></td>
                        <td className="px-4 md:px-8 py-6">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4">
                            <span className="font-bold text-slate-800 text-sm md:text-base">{m.player1}</span>
                            <span className="text-slate-300 font-black text-xs hidden sm:inline">vs</span>
                            <span className="font-bold text-slate-800 text-sm md:text-base">{m.player2}</span>
                          </div>
                        </td>
                        <td className="px-4 md:px-8 py-6">
                          <div className="flex items-center justify-center space-x-1 no-print">
                            <input type="number" value={m.score1} onChange={(e) => updateScore(m.id, 1, e.target.value)} className="w-10 md:w-14 h-10 md:h-12 rounded-lg md:rounded-xl border-2 border-slate-100 text-center font-black text-base md:text-lg focus:border-indigo-600 outline-none" />
                            <span className="font-black text-slate-200">-</span>
                            <input type="number" value={m.score2} onChange={(e) => updateScore(m.id, 2, e.target.value)} className="w-10 md:w-14 h-10 md:h-12 rounded-lg md:rounded-xl border-2 border-slate-100 text-center font-black text-base md:text-lg focus:border-indigo-600 outline-none" />
                          </div>
                          <div className="print-only hidden text-center font-black text-xl">{m.score1} - {m.score2}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {groups.map(g => (
                <div key={g.id} className="bg-white rounded-[2rem] shadow-xl overflow-hidden border border-slate-50">
                  <div className={`px-8 py-5 text-white font-black uppercase tracking-tight ${getGroupColor(g.id)}`}>BẢNG {g.id}</div>
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        <th className="px-8 py-4">VĐV</th>
                        <th className="px-4 py-4 text-center">Trận</th>
                        <th className="px-8 py-4 text-center">Tổng điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {calculateStandings(g.id).map((row, idx) => (
                        <tr key={row.playerName} className={idx === 0 ? 'bg-amber-50/30' : ''}>
                          <td className="px-8 py-5 font-bold text-slate-700">{idx === 0 && '🏆 '}{row.playerName}</td>
                          <td className="px-4 py-5 text-center font-medium text-slate-400">{row.matchesPlayed}</td>
                          <td className="px-8 py-5 text-center font-black text-indigo-600 text-lg">{row.totalPoints}</td>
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
    </Layout>
  );
};

const GroupCard: React.FC<{ group: Group, onAddPlayer: (n: string) => void, onRemovePlayer: (id: string) => void }> = ({ group, onAddPlayer, onRemovePlayer }) => {
  const [name, setName] = useState("");
  const submit = (e: any) => { e.preventDefault(); if (name.trim()) { onAddPlayer(name); setName(""); } };
  return (
    <div className="bg-white rounded-[2rem] shadow-lg border border-slate-100 flex flex-col h-[400px] overflow-hidden group">
      <div className={`p-5 flex items-center justify-between text-white font-black text-lg ${getGroupColor(group.id)}`}>
        <span>BẢNG {group.id}</span>
        <span className="text-[10px] bg-black/20 px-3 py-1 rounded-full uppercase tracking-widest">{group.players.length} VĐV</span>
      </div>
      <div className="flex-grow p-6 overflow-y-auto scrollbar-hide space-y-3">
        {group.players.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center opacity-20"><svg className="w-12 h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg><span className="text-[10px] font-black uppercase">Chưa có tên</span></div>
        ) : (
          group.players.map(p => (
            <div key={p.id} className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100 group/item hover:bg-white hover:border-indigo-200 transition-all">
              <span className="font-bold text-slate-700">{p.name}</span>
              <button onClick={() => onRemovePlayer(p.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover/item:opacity-100 transition-opacity"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
            </div>
          ))
        )}
      </div>
      <form onSubmit={submit} className="p-5 bg-slate-50 border-t border-slate-100">
        <div className="relative">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên VĐV..." className="w-full pl-6 pr-14 py-4 rounded-2xl border-2 border-transparent focus:border-indigo-600 outline-none font-bold text-sm" />
          <button type="submit" className="absolute right-2 top-2 p-2 bg-indigo-600 text-white rounded-xl shadow-md hover:scale-105 active:scale-95 transition-all"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg></button>
        </div>
      </form>
    </div>
  );
};

const getGroupColor = (id: string) => {
  const c: any = { A: "bg-blue-600", B: "bg-emerald-600", C: "bg-rose-600", D: "bg-amber-600", E: "bg-purple-600", F: "bg-cyan-600" };
  return c[id] || "bg-indigo-600";
};

export default App;
