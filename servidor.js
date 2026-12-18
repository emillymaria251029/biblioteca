const http = require("node:http");
const fs = require("node:fs");

const PUBLICOS = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/estilo.css": ["estilo.css", "text/css; charset=utf-8"],
    "/app.js": ["app.js", "text/javascript; charset=utf-8"]
};

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}

function carregarLeitores() {
    const texto = fs.readFileSync(__dirname + "/dados/leitores.json", "utf-8");
    return JSON.parse(texto);
}

function autenticar(codigo, senha) {
    const leitores = carregarLeitores();
    console.log("Procurando:", codigo, "| leitores carregados:", leitores.map(l => l.codigo));
    for (let i = 0; i < leitores.length; i++) {
        const leitor = leitores[i];
        if (leitor.codigo === codigo && leitor.senha === senha) {
            return leitor;
        }
    }
    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}


function lerData(iso) {
    const p = iso.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}
function formatarData(iso) {
    const p = iso.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
}

function gerarPortal(leitor) {
    const agora = new Date();
    const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    const MS_DIA = 24 * 60 * 60 * 1000;
    const emprestimos = leitor.emprestimos;
    let linhas = "";
    let pendentes = 0;
    let atrasados = 0;

    for (let i = 0; i < emprestimos.length; i++) {
        const e = emprestimos[i];
        let classeLinha = "";
        let situacao;

        if (e.devolucao !== null) {
            situacao = '<span class="ok">Devolvido em ' + formatarData(e.devolucao) + "</span>";
        } else {
            pendentes++;
            const dias = Math.round((hoje - lerData(e.prazo)) / MS_DIA);
            if (dias > 0) {
                atrasados++;
                classeLinha = ' class="atrasado"';
                situacao = '<span class="alerta">Atrasado há ' + dias + (dias === 1 ? " dia" : " dias") + "</span>";
            } else {
                situacao = '<span class="prazo">Pendente (no prazo)</span>';
            }
        }

        linhas += `
            <tr${classeLinha}>
                <td>${escaparHTML(e.livro)}</td>
                <td>${escaparHTML(e.autor)}</td>
                <td>${formatarData(e.retirada)}</td>
                <td>${formatarData(e.prazo)}</td>
                <td>${situacao}</td>
            </tr>`;
    }

    if (emprestimos.length === 0) {
        linhas = '<tr><td colspan="5">Nenhum empréstimo registrado.</td></tr>';
    }

    const valores = {
        NOME: escaparHTML(leitor.nome),
        CODIGO: escaparHTML(leitor.codigo),
        HOJE: formatarData(hoje.getFullYear() + "-" +
            String(hoje.getMonth() + 1).padStart(2, "0") + "-" +
            String(hoje.getDate()).padStart(2, "0")),
        TOTAL: emprestimos.length,
        PENDENTES: pendentes,
        ATRASADOS: atrasados,
        CLASSE_ATRASADOS: atrasados > 0 ? "risco" : "",
        EMPRESTIMOS: linhas
    };

    const modelo = fs.readFileSync(__dirname + "/paginas/portal.html", "utf-8");
    return modelo.replace(/\{\{(\w+)\}\}/g, function (_, chave) {
        return chave in valores ? String(valores[chave]) : "";
    });
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", function (parte) {
        dados += parte;
        if (dados.length > 10000) {
            requisicao.destroy();
        }
    });
    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const codigo = (formulario.get("codigo") || "").trim().toUpperCase();
            const senha = formulario.get("senha") || "";
            const leitor = autenticar(codigo, senha);
            resposta.setHeader("Cache-Control", "no-store");
            if (leitor === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "paginas/erro.html", "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + leitor.codigo);
                resposta.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                resposta.end(gerarPortal(leitor));
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    const caminho = requisicao.url.split("?")[0];

    if (requisicao.method === "GET") {
        if (Object.hasOwn(PUBLICOS, caminho)) {
            const publico = PUBLICOS[caminho];
            enviarArquivo(resposta, publico[0], publico[1]);
            return;
        }
        
        if (caminho.startsWith("/dados") || caminho.startsWith("/paginas") ||
            caminho.endsWith(".json")) {
            resposta.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Acesso proibido");
            return;
        }
    } else if (requisicao.method === "POST" && caminho === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "0.0.0.0");
console.log("Servidor iniciado em http://localhost:3000");
