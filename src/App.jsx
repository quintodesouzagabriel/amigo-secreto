import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { Search, Plus, ExternalLink, Trash2, Edit2, Lock, ImagePlus, X, Check } from 'lucide-react';

const CONFIG_ID = '00000000-0000-0000-0000-000000000001';

export default function App() {
  const [participantes, setParticipantes] = useState([]);
  const [sugestoes, setSugestoes] = useState([]);
  const [config, setConfig] = useState({
    id: CONFIG_ID,
    nome_evento: 'Amigo Secreto',
    faixa_preco: 'R$ 70 a R$ 139'
  });
  const [participanteAtivo, setParticipanteAtivo] = useState(null);

  // Estados para editar configurações direto na interface
  const [editandoConfig, setEditandoConfig] = useState(false);
  const [nomeEventoInput, setNomeEventoInput] = useState('');
  const [faixaPrecoInput, setFaixaPrecoInput] = useState('');
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  const [novoParticipante, setNovoParticipante] = useState('');
  const [novoPin, setNovoPin] = useState('');

  // Estados para o formulário de presentes
  const [nomePresente, setNomePresente] = useState('');
  const [linkPresente, setLinkPresente] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [imagemArquivo, setImagemArquivo] = useState(null);
  const [imagemPreview, setImagemPreview] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pinTentativa, setPinTentativa] = useState('');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    carregarDados();

    // Atualização em Tempo Real
    const canal = supabase
      .channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        carregarDados();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  async function carregarDados() {
    const { data: configData } = await supabase
      .from('configuracoes')
      .select('*')
      .eq('id', CONFIG_ID)
      .maybeSingle();

    if (configData) {
      setConfig(configData);
    }

    const { data: partData } = await supabase.from('participantes').select('*');
    if (partData) setParticipantes(partData);

    const { data: sugData } = await supabase.from('sugestoes').select('*');
    if (sugData) setSugestoes(sugData);
  }

  function abrirEdicaoConfig() {
    setNomeEventoInput(config.nome_evento || 'Amigo Secreto');
    setFaixaPrecoInput(config.faixa_preco || 'R$ 70 a R$ 139');
    setEditandoConfig(true);
  }

  async function salvarConfiguracoes(e) {
    e.preventDefault();
    if (salvandoConfig) return;

    setSalvandoConfig(true);
    try {
      const payload = {
        id: CONFIG_ID,
        nome_evento: nomeEventoInput.trim() || 'Amigo Secreto',
        faixa_preco: faixaPrecoInput.trim() || 'Definir'
      };

      const { error } = await supabase
        .from('configuracoes')
        .upsert(payload, { onConflict: 'id' });

      if (error) throw error;

      setConfig(payload);
      setEditandoConfig(false);
    } catch (err) {
      alert('Não foi possível salvar a configuração: ' + (err.message || 'erro desconhecido'));
    } finally {
      setSalvandoConfig(false);
    }
  }

  function lidarComImagem(e) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    if (!arquivo.type.startsWith('image/')) {
      return alert('Selecione um ficheiro de imagem válido (JPG, PNG, WEBP).');
    }

    if (arquivo.size > 5 * 1024 * 1024) {
      return alert('A imagem deve ter no máximo 5 MB.');
    }

    setImagemArquivo(arquivo);
    setImagemPreview(URL.createObjectURL(arquivo));
  }

  function limparImagem() {
    setImagemArquivo(null);
    setImagemPreview('');
    const inputFile = document.getElementById('input-imagem-presente');
    if (inputFile) inputFile.value = '';
  }

  async function fazerUploadImagem(arquivo) {
    const extensao = arquivo.name.split('.').pop()?.toLowerCase() || 'jpg';
    const nomeUnico = `${participanteAtivo.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;

    const { error: uploadError } = await supabase.storage
      .from('presentes')
      .upload(nomeUnico, arquivo, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from('presentes')
      .getPublicUrl(nomeUnico);

    return data.publicUrl;
  }

  async function adicionarParticipante(e) {
    e.preventDefault();
    if (!novoParticipante || !novoPin) return alert('Preencha nome e um PIN de 4 dígitos!');

    await supabase.from('participantes').insert([
      { nome: novoParticipante, pin: novoPin }
    ]);

    setNovoParticipante('');
    setNovoPin('');
  }

  async function adicionarPresente(e) {
    e.preventDefault();
    if (!participanteAtivo || enviando) return;

    if (participanteAtivo.pin !== pinTentativa) {
      return alert('PIN incorreto! Você só pode editar a sua própria lista.');
    }

    setEnviando(true);

    try {
      let imagemUrl = null;

      if (imagemArquivo) {
        imagemUrl = await fazerUploadImagem(imagemArquivo);
      }

      const { error } = await supabase.from('sugestoes').insert([{
        participante_id: participanteAtivo.id,
        nome_presente: nomePresente,
        link: linkPresente,
        observacoes: observacoes,
        imagem_url: imagemUrl
      }]);

      if (error) throw error;

      setNomePresente('');
      setLinkPresente('');
      setObservacoes('');
      limparImagem();
    } catch (err) {
      alert('Não foi possível guardar o presente: ' + (err.message || 'erro desconhecido'));
    } finally {
      setEnviando(false);
    }
  }

  async function removerPresente(idPresente) {
    const pin = prompt('Digite o seu PIN para excluir:');
    if (pin === participanteAtivo.pin) {
      await supabase.from('sugestoes').delete().eq('id', idPresente);
    } else {
      alert('PIN incorreto!');
    }
  }

  const presentesFiltrados = sugestoes
    .filter(s => s.participante_id === participanteAtivo?.id)
    .filter(s => s.nome_presente.toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      <header className="bg-blue-900 text-white p-6 shadow-md text-center">
        <h1 className="text-2xl md:text-3xl font-bold">{config.nome_evento || 'Amigo Secreto'}</h1>

        {!editandoConfig ? (
          <div className="mt-2 flex items-center justify-center gap-2">
            <p className="text-orange-400 font-medium">
              Valor Sugerido: {config.faixa_preco || 'Definir'}
            </p>
            <button
              type="button"
              onClick={abrirEdicaoConfig}
              title="Editar valor sugerido e nome do evento"
              className="inline-flex items-center gap-1 text-xs bg-blue-800 hover:bg-blue-700 text-orange-300 px-2.5 py-1 rounded-full transition"
            >
              <Edit2 className="w-3 h-3" /> Editar
            </button>
          </div>
        ) : (
          <form
            onSubmit={salvarConfiguracoes}
            className="mt-4 max-w-xl mx-auto bg-blue-950/70 p-4 rounded-xl border border-blue-700 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
          >
            <input
              type="text"
              placeholder="Nome do evento"
              value={nomeEventoInput}
              onChange={e => setNomeEventoInput(e.target.value)}
              className="flex-1 p-2 rounded bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            <input
              type="text"
              placeholder="Ex: R$ 70 a R$ 139"
              value={faixaPrecoInput}
              onChange={e => setFaixaPrecoInput(e.target.value)}
              className="flex-1 p-2 rounded bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="submit"
                disabled={salvandoConfig}
                className="inline-flex items-center justify-center gap-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-semibold px-3 py-2 rounded transition"
              >
                <Check className="w-4 h-4" /> {salvandoConfig ? 'A guardar...' : 'Guardar'}
              </button>
              <button
                type="button"
                onClick={() => setEditandoConfig(false)}
                className="inline-flex items-center justify-center bg-blue-800 hover:bg-blue-700 text-white text-sm px-2.5 py-2 rounded transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <span className="text-xs text-blue-200 mt-2 flex justify-center items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
          Sincronizado em tempo real
        </span>
      </header>

      <main className="max-w-5xl mx-auto p-4 grid md:grid-cols-3 gap-6 mt-6">
        <aside className="md:col-span-1 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-bold text-blue-900 mb-4 border-b pb-2">Participantes</h2>

          <ul className="space-y-2 mb-6">
            {participantes.map(p => (
              <li key={p.id}>
                <button
                  onClick={() => { setParticipanteAtivo(p); setPinTentativa(''); limparImagem(); }}
                  className={`w-full text-left px-4 py-3 rounded-lg transition-colors flex justify-between items-center ${participanteAtivo?.id === p.id ? 'bg-orange-500 text-white font-bold' : 'bg-slate-100 hover:bg-slate-200'}`}
                >
                  {p.nome}
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={adicionarParticipante} className="bg-blue-50 p-4 rounded-lg space-y-3">
            <h3 className="font-semibold text-blue-900 text-sm">Entrar na Brincadeira</h3>
            <input type="text" placeholder="Seu Nome" value={novoParticipante} onChange={e => setNovoParticipante(e.target.value)} className="w-full p-2 rounded border border-blue-200 text-sm focus:outline-none focus:border-orange-500" />
            <input type="password" placeholder="Crie um PIN (4 dígitos)" value={novoPin} onChange={e => setNovoPin(e.target.value)} maxLength={4} className="w-full p-2 rounded border border-blue-200 text-sm focus:outline-none focus:border-orange-500" />
            <button type="submit" className="w-full bg-blue-900 text-white p-2 rounded text-sm hover:bg-blue-800 transition">Adicionar Participante</button>
          </form>
        </aside>

        <section className="md:col-span-2 bg-white p-4 md:p-6 rounded-xl shadow-sm border border-slate-200">
          {!participanteAtivo ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 py-20">
              <span className="text-4xl mb-4">🎁</span>
              <p>Selecione um participante ao lado para ver a lista.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col md:flex-row justify-between md:items-center mb-6 gap-4">
                <h2 className="text-xl font-bold text-blue-900">Lista de {participanteAtivo.nome}</h2>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input type="text" placeholder="Buscar presente..." value={busca} onChange={e => setBusca(e.target.value)} className="pl-9 pr-4 py-2 border rounded-full text-sm bg-slate-50 focus:outline-none focus:border-orange-500 w-full md:w-auto" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 mb-8">
                {presentesFiltrados.length === 0 ? <p className="text-sm text-slate-500">Nenhum presente na lista ainda.</p> : null}
                {presentesFiltrados.map(s => (
                  <div key={s.id} className="p-4 border border-slate-100 bg-slate-50 rounded-lg flex flex-col sm:flex-row justify-between sm:items-center gap-4 hover:shadow-md transition">
                    <div className="flex items-start sm:items-center gap-4">
                      {s.imagem_url && (
                        <a href={s.imagem_url} target="_blank" rel="noreferrer" className="shrink-0">
                          <img
                            src={s.imagem_url}
                            alt={s.nome_presente}
                            className="w-20 h-20 object-cover rounded-lg border border-slate-200 bg-white"
                          />
                        </a>
                      )}
                      <div>
                        <h3 className="font-bold text-slate-800">{s.nome_presente}</h3>
                        {s.observacoes && <p className="text-sm text-slate-600 mt-1">{s.observacoes}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {s.link && (
                        <a href={s.link} target="_blank" rel="noreferrer" className="text-xs bg-orange-100 text-orange-700 px-3 py-1.5 rounded-full font-semibold flex items-center gap-1 hover:bg-orange-200">
                          <ExternalLink className="w-3 h-3" /> Ver na Loja
                        </a>
                      )}
                      <button onClick={() => removerPresente(s.id)} className="text-red-400 hover:text-red-600 p-2"><Trash2 className="w-4 h-4"/></button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-blue-900/5 p-4 md:p-6 rounded-xl border border-blue-100 mt-auto">
                <h3 className="font-bold text-blue-900 flex items-center gap-2 mb-4"><Lock className="w-4 h-4 text-orange-500"/> Área de {participanteAtivo.nome}</h3>
                <p className="text-xs text-slate-500 mb-4">Adicione presentes à sua lista inserindo o seu PIN de segurança.</p>

                <form onSubmit={adicionarPresente} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <input type="text" required placeholder="Nome do Presente" value={nomePresente} onChange={e => setNomePresente(e.target.value)} className="p-2 border rounded focus:border-orange-500 focus:outline-none" />
                    <input type="url" placeholder="Link da Loja (opcional)" value={linkPresente} onChange={e => setLinkPresente(e.target.value)} className="p-2 border rounded focus:border-orange-500 focus:outline-none" />
                  </div>
                  <input type="text" placeholder="Observações (Tamanho, voltagem, cor...)" value={observacoes} onChange={e => setObservacoes(e.target.value)} className="w-full p-2 border rounded focus:border-orange-500 focus:outline-none" />

                  <div className="bg-white p-3 rounded-lg border border-dashed border-slate-300">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="input-imagem-presente" className="cursor-pointer inline-flex items-center gap-2 text-sm font-medium text-blue-900 hover:text-orange-600">
                        <ImagePlus className="w-4 h-4 text-orange-500" />
                        <span>{imagemArquivo ? 'Trocar foto do presente' : 'Adicionar foto do presente (opcional)'}</span>
                      </label>
                      {imagemArquivo && (
                        <button type="button" onClick={limparImagem} className="text-xs text-red-500 hover:text-red-700 inline-flex items-center gap-1">
                          <X className="w-3.5 h-3.5" /> Remover foto
                        </button>
                      )}
                    </div>
                    <input
                      id="input-imagem-presente"
                      type="file"
                      accept="image/*"
                      onChange={lidarComImagem}
                      className="hidden"
                    />
                    {imagemPreview && (
                      <div className="mt-3 flex items-center gap-3">
                        <img src={imagemPreview} alt="Pré-visualização" className="w-16 h-16 object-cover rounded border border-slate-200" />
                        <span className="text-xs text-slate-600 truncate">{imagemArquivo?.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4 items-center border-t pt-4 border-slate-200">
                    <input type="password" required placeholder="O seu PIN" value={pinTentativa} onChange={e => setPinTentativa(e.target.value)} maxLength={4} className="w-32 p-2 border rounded focus:border-orange-500 focus:outline-none text-center tracking-widest" />
                    <button type="submit" disabled={enviando} className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-bold py-2 rounded flex items-center justify-center gap-2 transition">
                      <Plus className="w-5 h-5" /> {enviando ? 'A guardar...' : 'Adicionar à Lista'}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
