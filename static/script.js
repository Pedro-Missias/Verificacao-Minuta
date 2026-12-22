const API_URL = "/auditar";
let modoArquivo = false;
let ultimosDados = null;

function abrirTab(tipo) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('ativa'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('ativa'));
    document.getElementById(`tab-${tipo}`).classList.add('ativa');
    event.target.classList.add('ativa');
    modoArquivo = (tipo === 'arquivo');
}

function mostrarRevisao() {
    document.getElementById('tela-editor').classList.remove('ativa');
    document.getElementById('tela-revisao').classList.add('ativa');
}

function voltarEditor() {
    document.getElementById('tela-revisao').classList.remove('ativa');
    document.getElementById('tela-editor').classList.add('ativa');
    document.getElementById('documento-renderizado').innerHTML = "";
    document.getElementById('erros-resolucao-lista').innerHTML = "";
    document.getElementById('erros-anexo-lista').innerHTML = "";
    document.getElementById('grupo-resolucao').style.display = "none";
    document.getElementById('grupo-anexo').style.display = "none";
    document.getElementById('msg-sucesso').style.display = "none";
    document.getElementById('btn-baixar').style.display = "none";
    
    const btnCorrigirTudo = document.getElementById('btn-corrigir-tudo');
    if (btnCorrigirTudo) btnCorrigirTudo.style.display = "none";
}

async function analisarTexto() {
    let configFetch = {};
    if (modoArquivo) {
        const inputArquivo = document.getElementById('input-arquivo');
        if (!inputArquivo || inputArquivo.files.length === 0) {
            alert("Por favor, selecione um arquivo primeiro.");
            return;
        }
        
        const formData = new FormData();
        formData.append("arquivo", inputArquivo.files[0]);
        configFetch = {
            url: API_URL + "/arquivo",
            options: {
                method: "POST",
                body: formData 
            }
        };
    } else {
        const textoParaEnviar = document.getElementById('input-texto').value;
        if (!textoParaEnviar.trim()) { alert("O texto está vazio."); return; }
        
        configFetch = {
            url: API_URL,
            options: {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ texto: textoParaEnviar })
            }
        };
    }
    
    const btn = document.querySelector('.btn-primario');
    btn.innerText = "Analisando...";
    btn.disabled = true;
    
    try {
        const response = await fetch(configFetch.url, configFetch.options);
        const responseText = await response.text(); // Lê como texto antes de tentar converter
        
        let data = {};
        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch (e) {
                throw new Error(`O servidor retornou um formato inválido (Status ${response.status}).`);
            }
        }
        
        if (!response.ok) {
            throw new Error(data.detail || `Erro no processamento do servidor (Status ${response.status})`);
        }
        
        if (!responseText) {
            throw new Error("O servidor retornou uma resposta vazia.");
        }
        
        ultimosDados = data;
        
        if (modoArquivo && data.texto_extraido) {
            document.getElementById('input-texto').value = data.texto_extraido;
        }
        
        renderizarResultado(data);
        mostrarRevisao();
        
    } catch (error) {
        alert("Erro na análise: " + error.message);
    } finally {
        btn.innerText = "Analisar Documento";
        btn.disabled = false;
    }
}

function renderizarResultado(data) {
    document.getElementById('tipo-documento-badge').innerText = "Tipo: " + data.tipo_documento;
    document.getElementById('documento-renderizado').innerHTML = data.html;
    document.getElementById('btn-baixar').style.display = "inline-flex";
    
    const listaRes = document.getElementById('erros-resolucao-lista');
    const listaAnx = document.getElementById('erros-anexo-lista');
    const grupoRes = document.getElementById('grupo-resolucao');
    const grupoAnx = document.getElementById('grupo-anexo');
    const msgSucesso = document.getElementById('msg-sucesso');
    const btnCorrigirTudo = document.getElementById('btn-corrigir-tudo');
    
    listaRes.innerHTML = "";
    listaAnx.innerHTML = "";
    grupoRes.style.display = "none";
    grupoAnx.style.display = "none";
    msgSucesso.style.display = "none";
    
    if (btnCorrigirTudo) btnCorrigirTudo.style.display = "none";
    
    if (!data.erros || data.erros.length === 0) {
        msgSucesso.style.display = "block";
        return;
    }
    
    let temErroRes = false;
    let temErroAnx = false;
    let contaCorrigiveis = 0;
    
    data.erros.forEach(erro => {
        if (erro.correcao) contaCorrigiveis++;
        
        const card = document.createElement('div');
        card.className = 'card-erro';
        
        if (erro.nivel === 'ALERTA') {
            card.classList.add('alerta');
        }
        
        let botoesHtml = "";
        if (erro.tem_link) {
            botoesHtml += `<div class="btn-ir" onclick="rolarParaErro('${erro.id}')">Exibir no texto</div>`;
        }
        if (erro.correcao) {
            const originalEscaped = erro.correcao.original.replace(/"/g, '&quot;').replace(/'/g, "\\'");
            const novoEscaped = erro.correcao.novo.replace(/"/g, '&quot;').replace(/'/g, "\\'");
            
            botoesHtml += `
                <div class="btn-corrigir" onclick="aplicarCorrecao('${originalEscaped}', '${novoEscaped}')" style="margin-left:8px;">
                    Aplicar Sugestão
                </div>
            `;
        }
        
        card.innerHTML = `
            <div class="card-titulo">${erro.regra}</div>
            <div class="card-msg">${erro.mensagem}</div>
            <div style="display:flex; margin-top:8px;">
                ${botoesHtml}
            </div>
        `;
        
        if (erro.contexto === "Resolução") {
            listaRes.appendChild(card);
            temErroRes = true;
        } else {
            listaAnx.appendChild(card);
            temErroAnx = true;
        }
    });
    
    if (temErroRes) grupoRes.style.display = "block";
    if (temErroAnx) grupoAnx.style.display = "block";
    
    // Lógica para singular e plural
    if (contaCorrigiveis > 0 && btnCorrigirTudo) {
        btnCorrigirTudo.style.display = "inline-flex";
        
        if (contaCorrigiveis === 1) {
            btnCorrigirTudo.innerText = `Corrigir 1 erro automaticamente`;
        } else {
            btnCorrigirTudo.innerText = `Corrigir ${contaCorrigiveis} erros automaticamente`;
        }
    }
}

function rolarParaErro(id) {
    const elemento = document.getElementById(id);
    if (elemento) {
        document.querySelectorAll('mark.focado').forEach(el => el.classList.remove('focado'));
        elemento.classList.add('focado');
        elemento.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function aplicarCorrecao(original, novo) {
    const textarea = document.getElementById('input-texto');
    let textoAtual = textarea.value;
    
    if (textoAtual.includes(original)) {
        const textoNovo = textoAtual.replace(original, novo);
        textarea.value = textoNovo;
        analisarTexto();
        mostrarToast("Alteração aplicada no editor.");
    } else {
        alert("O trecho original foi modificado ou não encontrado.");
    }
}

function corrigirTudoAutomaticamente() {
    if (!ultimosDados || !ultimosDados.erros) {
        alert("Nenhum dado para correção localizado.");
        return;
    }
    
    const textarea = document.getElementById('input-texto');
    let texto = textarea.value;
    let correcoesAplicadas = 0;
    const errosCorrigiveis = ultimosDados.erros.filter(e => e.correcao && e.correcao.original);
    
    errosCorrigiveis.forEach(erro => {
        const original = erro.correcao.original;
        const novoTexto = erro.correcao.novo;
        
        if (texto.includes(original)) {
            texto = texto.replace(original, novoTexto);
            correcoesAplicadas++;
        }
    });
    
    if (correcoesAplicadas > 0) {
        textarea.value = texto;
        analisarTexto();
        mostrarToast(`${correcoesAplicadas} correções automáticas aplicadas.`);
    } else {
        alert("Nenhuma alteração pôde ser aplicada. O texto diverge da análise.");
    }
}

function atualizarNomeArquivo() {
    const input = document.getElementById('input-arquivo');
    const nomeArquivoDisplay = document.getElementById('nome-arquivo');
    
    if (input.files.length > 0) {
        nomeArquivoDisplay.innerHTML = `<span style="font-weight: 600;">Arquivo carregado:</span> <br> ${input.files[0].name}`;
        analisarTexto();
    } else {
        nomeArquivoDisplay.innerHTML = "Clique para selecionar um arquivo (.pdf ou .docx)";
    }
}

function mostrarToast(mensagem) {
    const toast = document.getElementById("toast");
    toast.innerText = mensagem;
    toast.classList.add("mostrar");
    
    setTimeout(() => {
        toast.classList.remove("mostrar");
    }, 3000);
}

function baixarDocumento() {
    const texto = document.getElementById('input-texto').value;
    if (!texto) {
        mostrarToast("Não há conteúdo para exportar.");
        return;
    }
    
    const blob = new Blob([texto], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Minuta_Auditoria.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    
    mostrarToast("Exportação do documento concluída.");
}