const DB_URL = "https://trizon-oficial-default-rtdb.firebaseio.com/";

const App = {
    user: null, db: {estoque:{}, pedidos:{}, faturados:{}, usuarios:{}}, cart: [],
    
    async init() {
        UI.startClock();
        await this.sync();
        setInterval(() => this.sync(), 4000);
    },

    async sync() {
        try {
            const res = await fetch(`${DB_URL}.json`);
            const data = await res.json();
            if(data) this.db = data;
            if(this.user) {
                const u = this.db.usuarios[this.user.name];
                document.getElementById('comissao-box').innerText = "MINHA COMISSÃO: R$ " + (u?.comissao || 0).toLocaleString('pt-BR', {minimumFractionDigits:2});
                this.applyPerms();
            }
        } catch(e) { console.error("Erro na sincronização."); }
    },

    applyPerms() {
        const lvl = this.user.level;
        document.querySelectorAll('.menu-section').forEach(sec => {
            sec.style.display = sec.classList.contains(`access-${lvl}`) ? 'flex' : 'none';
        });
    },

    async login() {
        const u = document.getElementById('log-user').value.toLowerCase().trim();
        const p = document.getElementById('log-pass').value;
        const res = await fetch(`${DB_URL}usuarios/${u}.json`);
        const data = await res.json();
        if(data && data.pass === p) {
            this.user = {name: u, level: data.level};
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('main-app').style.display = 'flex';
            document.getElementById('user-display').innerText = u.toUpperCase();
            document.getElementById('user-level-badge').innerText = data.level.toUpperCase();
            this.init(); Nav.to('home');
        } else alert("ACESSO NEGADO!");
    }
};

const Nav = {
    to(v) {
        const b = document.getElementById('view-content');
        document.getElementById('view-title').innerText = "SISTEMA TRIZON > " + v.toUpperCase();
        b.innerHTML = ""; App.cart = [];
        switch(v) {
            case 'pedido': this.renderPedido(b); break;
            case 'os': this.renderOS(b); break;
            case 'despacho': this.renderDespacho(b); break;
            case 'estoque': this.renderEstoque(b); break;
            case 'faturamento': this.renderFat(b); break;
            case 'dashboard': this.renderDash(b); break;
            case 'usuarios': this.renderUsuarios(b); break;
            default: b.innerHTML = "<center><h1 style='margin-top:150px'>SISTEMA PRONTO</h1></center>";
        }
    },

    renderPedido(el) {
        el.innerHTML = `
        <div class="split-view">
            <div class="panel-left">
                <h3>NOVO PEDIDO</h3>
                <label>NOME CLIENTE / EMPRESA:</label>
                <input type="text" id="p-cli" class="full input-win">
                <label>BUSCAR PRODUTO:</label>
                <input type="text" class="full input-win" onkeyup="Logic.search(this.value, 'p')" placeholder="Digite nome ou código...">
                <div id="p-res" class="res-list"></div>
                <hr>
                <label>DESCONTO (%):</label>
                <input type="number" id="p-desc" value="0" class="full input-win" oninput="Logic.calcCart()">
                <div class="total-display">TOTAL: <h1 id="p-total">R$ 0,00</h1></div>
                <button class="win-btn btn-green full" onclick="Logic.saveOrder()">LANÇAR PARA FATURAMENTO</button>
            </div>
            <div class="panel-right">
                <table class="win-table">
                    <thead><tr><th>Cod</th><th>Item</th><th>Qtd</th><th>Unit.</th><th>Sub</th><th>X</th></tr></thead>
                    <tbody id="p-cart-body"></tbody>
                </table>
            </div>
        </div>`;
    },

    renderOS(el) {
        el.innerHTML = `
        <div class="window os-container">
            <h3>🛠️ ORDEM DE SERVIÇO - PROGRAMAÇÃO / SOCIAL MEDIA</h3>
            <div class="grid-2">
                <div><label>CLIENTE / EMPRESA:</label><input id="os-cli" class="full input-win"></div>
                <div><label>CPF / CNPJ:</label><input id="os-doc" class="full input-win"></div>
            </div>
            <label>DESCRIÇÃO DOS SERVIÇOS:</label>
            <textarea id="os-serv" class="full input-win" style="height:80px"></textarea>
            <div class="grid-3">
                <div><label>VALOR BRUTO (R$):</label><input type="number" id="os-val" class="full input-win" oninput="Logic.calcOS()"></div>
                <div><label>DESCONTO (%):</label><input type="number" id="os-desc" value="0" class="full input-win" oninput="Logic.calcOS()"></div>
                <div><label>COMISSÃO (%) :</label><input type="number" id="os-com" value="10" class="full input-win"></div>
            </div>
            <div class="total-display">VALOR LÍQUIDO O.S.: <h1 id="os-total">R$ 0,00</h1></div>
            <button class="win-btn btn-green full" onclick="Logic.saveOS()">FINALIZAR E FATURAR O.S.</button>
        </div>`;
    },

    renderDespacho(el) {
        el.innerHTML = `
        <div class="split-view">
            <div class="panel-left">
                <h3>ORDEM DE DESPACHO</h3>
                <label>EMPRESA DESTINO:</label><input id="d-cli" class="full input-win">
                <label>ADICIONAR PRODUTO:</label><input type="text" class="full input-win" onkeyup="Logic.search(this.value, 'd')">
                <div id="d-res" class="res-list"></div>
                <button class="win-btn btn-green full" style="margin-top:20px" onclick="Logic.printDespacho()">GERAR PDF / IMPRIMIR</button>
            </div>
            <div class="panel-right">
                <table class="win-table">
                    <thead><tr><th>SKU</th><th>Item</th><th>Qtd</th><th>Unit</th><th>Total</th><th>X</th></tr></thead>
                    <tbody id="d-cart-body"></tbody>
                </table>
            </div>
        </div>`;
    },

    renderEstoque(el) {
        const isAdminEstoque = (App.user.level === 'admin' || App.user.level === 'estoque');
        el.innerHTML = `
        <div class="toolbar">
            <input type="text" placeholder="Filtrar estoque..." class="input-win" style="width:300px" onkeyup="Estoque.filter(this.value)">
            ${isAdminEstoque ? `<button class="win-btn btn-green" onclick="Estoque.modal()">+ NOVO PRODUTO</button>` : ''}
            <button class="win-btn" onclick="Estoque.report()">LISTA REPOSIÇÃO</button>
        </div>
        <table class="win-table">
            <thead>
                <tr><th>SKU</th><th>NOME</th>${isAdminEstoque ? '<th>CUSTO</th>' : ''}<th>VAREJO</th><th>ATACADO</th><th>SALDO</th><th>AÇÕES</th></tr>
            </thead>
            <tbody id="e-body"></tbody>
        </table>`;
        Estoque.filter("");
    },

    renderDash(el) {
        el.innerHTML = `
        <div class="dash-cards">
            <div class="card">FATURADO HOJE: <h2 id="dash-hoje">R$ 0,00</h2></div>
            <div class="card" style="background:#2980b9">FATURADO MÊS: <h2 id="dash-mes">R$ 0,00</h2></div>
        </div>
        <div class="toolbar">
            <input type="text" placeholder="Pesquisar por Nº, Nome, CPF/CNPJ ou Data..." class="full input-win" onkeyup="Dash.filter(this.value)">
        </div>
        <table class="win-table">
            <thead><tr><th>Nº</th><th>DATA</th><th>CLIENTE / DOCUMENTO</th><th>TOTAL</th><th>VENDEDOR</th></tr></thead>
            <tbody id="d-body"></tbody>
        </table>`;
        Dash.filter("");
    },

    renderFat(el) {
        el.innerHTML = `<h3>AGUARDANDO PAGAMENTO (ADMIN)</h3><table class="win-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th>Valor</th><th>Ação</th></tr></thead><tbody id="f-body"></tbody></table>`;
        for(let id in App.db.pedidos) {
            let p = App.db.pedidos[id];
            document.getElementById('f-body').innerHTML += `<tr><td>#${id.slice(-5)}</td><td>${p.cliente}</td><td>${p.data}</td><td>R$ ${p.total}</td><td><button class="win-btn btn-green" onclick="Logic.modalFaturar('${id}')">CONFIRMAR PGTO</button></td></tr>`;
        }
    },

    renderUsuarios(el) {
        el.innerHTML = `
        <div class="window" style="margin-bottom:20px">
            <div class="window-body">
                <h3>CRIAR NOVO ACESSO</h3>
                <div class="grid-3">
                    <input id="u-name" placeholder="Login" class="input-win">
                    <input id="u-pass" placeholder="Senha" class="input-win">
                    <select id="u-lvl" class="input-win">
                        <option value="funcionario">FUNCIONÁRIO</option>
                        <option value="estoque">ESTOQUE</option>
                        <option value="admin">ADMIN</option>
                    </select>
                </div>
                <button class="win-btn btn-green" onclick="Logic.saveUser()">SALVAR USUÁRIO</button>
            </div>
        </div>
        <table class="win-table"><thead><tr><th>Login</th><th>Senha</th><th>Nível</th><th>Comissão</th><th>Ação</th></tr></thead><tbody id="u-body"></tbody></table>`;
        for(let n in App.db.usuarios) {
            let u = App.db.usuarios[n];
            document.getElementById('u-body').innerHTML += `<tr><td><b>${n}</b></td><td>${u.pass}</td><td>${u.level}</td><td>R$ ${(u.comissao||0).toFixed(2)}</td><td><button class="btn-red" onclick="Logic.delUser('${n}')">EXCLUIR</button></td></tr>`;
        }
    }
};

const Logic = {
    search(q, mode) {
        const res = document.getElementById(mode === 'p' ? 'p-res' : 'd-res'); res.innerHTML = "";
        if(q.length < 2) return;
        for(let id in App.db.estoque) {
            let p = App.db.estoque[id];
            if(p.nome.toLowerCase().includes(q.toLowerCase()) || p.cod.includes(q)) {
                let div = document.createElement('div'); div.className = "item-res";
                div.innerHTML = `<b>[${p.cod}]</b> ${p.nome} (Saldo: ${p.qtd})`;
                div.onclick = () => {
                    let qtd = prompt("Quantidade:", 1); if(!qtd) return;
                    let prc = (mode==='p') ? prompt("Valor Unitário:", p.varejo) : p.varejo;
                    App.cart.push({id_db: id, sku: p.cod, nome: p.nome, qtd: parseInt(qtd), prc: parseFloat(prc)});
                    mode === 'p' ? this.renderCartPedido() : this.renderCartDespacho();
                    res.innerHTML = "";
                };
                res.appendChild(div);
            }
        }
    },

    renderCartPedido() {
        let b = document.getElementById('p-cart-body'); b.innerHTML = "";
        App.cart.forEach((it, idx) => {
            b.innerHTML += `<tr><td>${it.sku}</td><td>${it.nome}</td><td>${it.qtd}</td><td>${it.prc.toFixed(2)}</td><td>${(it.qtd*it.prc).toFixed(2)}</td><td onclick="App.cart.splice(${idx},1);Logic.renderCartPedido()">[X]</td></tr>`;
        });
        this.calcCart();
    },

    renderCartDespacho() {
        let b = document.getElementById('d-cart-body'); b.innerHTML = "";
        App.cart.forEach((it, idx) => {
            b.innerHTML += `<tr><td>${it.sku}</td><td>${it.nome}</td><td>${it.qtd}</td><td>${it.prc}</td><td>${(it.qtd*it.prc).toFixed(2)}</td><td onclick="App.cart.splice(${idx},1);Logic.renderCartDespacho()">[X]</td></tr>`;
        });
    },

    calcCart() {
        let sub = 0; App.cart.forEach(it => sub += it.qtd * it.prc);
        let d = document.getElementById('p-desc').value;
        let tot = sub - (sub * (d/100));
        document.getElementById('p-total').innerText = "R$ " + tot.toFixed(2);
    },

    calcOS() {
        let v = parseFloat(document.getElementById('os-val').value || 0);
        let d = parseFloat(document.getElementById('os-desc').value || 0);
        document.getElementById('os-total').innerText = "R$ " + (v - (v*(d/100))).toFixed(2);
    },

    async saveOrder() {
        if(!App.cart.length) return alert("Carrinho vazio!");
        const data = { cliente: document.getElementById('p-cli').value, total: document.getElementById('p-total').innerText.replace("R$ ",""), vendedor: App.user.name, data: new Date().toLocaleDateString(), itens: App.cart };
        await fetch(`${DB_URL}pedidos.json`, {method:'POST', body: JSON.stringify(data)});
        alert("PEDIDO LANÇADO!"); Nav.to('home');
    },

    async saveOS() {
        const tot = document.getElementById('os-total').innerText.replace("R$ ","");
        const comP = document.getElementById('os-com').value;
        const data = { cliente: document.getElementById('os-cli').value, doc: document.getElementById('os-doc').value, total: tot, vendedor: App.user.name, dataFat: new Date().toLocaleDateString(), pgto: 'SERVIÇO PROGRAMAÇÃO', itens: [{sku:'SERV', nome:'OS PROG/MEDIA', qtd:1, prc: tot}] };
        const idFat = Date.now();
        await fetch(`${DB_URL}faturados/${idFat}.json`, {method:'PUT', body: JSON.stringify(data)});
        const comVal = parseFloat(tot) * (comP/100);
        const u = await (await fetch(`${DB_URL}usuarios/${App.user.name}.json`)).json();
        await fetch(`${DB_URL}usuarios/${App.user.name}/comissao.json`, {method:'PUT', body: (u.comissao || 0) + comVal});
        alert("O.S. FINALIZADA!"); Nav.to('dashboard');
    },

    async modalFaturar(id) {
        const p = App.db.pedidos[id];
        UI.modal("FINALIZAR FATURAMENTO", `
            <div class="grid-2">
                <div><label>CLIENTE:</label><input id="f-cli" value="${p.cliente}" class="full input-win"></div>
                <div><label>CPF / CNPJ:</label><input id="f-doc" class="full input-win"></div>
                <div style="grid-column: span 2"><label>ENDEREÇO ENTREGA:</label><input id="f-end" class="full input-win"></div>
                <div><label>FORMA PGTO:</label><input id="f-pgto" class="full input-win" value="PIX / CARTÃO"></div>
                <div><label>COMISSÃO VEND. (%):</label><input id="f-com" type="number" value="5" class="full input-win"></div>
            </div>
            <h2 align="right">TOTAL: R$ ${p.total}</h2>
        `, `<button class="win-btn btn-green" onclick="Logic.confirmarFat('${id}')">CONCLUIR E BAIXAR ESTOQUE</button>`);
    },

    async confirmarFat(id) {
        const p = App.db.pedidos[id];
        const comP = document.getElementById('f-com').value;
        const dataFat = { ...p, cliente: document.getElementById('f-cli').value, doc: document.getElementById('f-doc').value, end: document.getElementById('f-end').value, pgto: document.getElementById('f-pgto').value, dataFat: new Date().toLocaleDateString() };
        await fetch(`${DB_URL}faturados/${id}.json`, {method:'PUT', body: JSON.stringify(dataFat)});
        
        for(let it of p.itens) {
            let pr = App.db.estoque[it.id_db];
            if(pr) await fetch(`${DB_URL}estoque/${it.id_db}/qtd.json`, {method:'PUT', body: (pr.qtd - it.qtd)});
        }
        
        const comVal = parseFloat(p.total) * (comP/100);
        const u = await (await fetch(`${DB_URL}usuarios/${p.vendedor}.json`)).json();
        await fetch(`${DB_URL}usuarios/${p.vendedor}/comissao.json`, {method:'PUT', body: (u.comissao || 0) + comVal});
        
        await fetch(`${DB_URL}pedidos/${id}.json`, {method:'DELETE'});
        UI.closeModal(); Nav.to('dashboard');
    },

    async saveUser() {
        const n = document.getElementById('u-name').value.toLowerCase().trim();
        const p = document.getElementById('u-pass').value;
        const l = document.getElementById('u-lvl').value;
        if(!n || !p) return alert("Preencha tudo!");
        await fetch(`${DB_URL}usuarios/${n}.json`, {method:'PUT', body: JSON.stringify({pass:p, level:l, comissao:0})});
        Nav.to('usuarios');
    },

    async delUser(n) { if(confirm("Remover acesso?")) { await fetch(`${DB_URL}usuarios/${n}.json`, {method:'DELETE'}); Nav.to('usuarios'); } },

    printDespacho() {
        const cli = document.getElementById('d-cli').value;
        let rows = ""; App.cart.forEach(it => rows += `<tr><td>${it.sku}</td><td>${it.nome}</td><td>${it.qtd}</td><td>R$ ${it.prc}</td><td>R$ ${(it.qtd*it.prc).toFixed(2)}</td></tr>`);
        UI.modal("ORDEM DE DESPACHO", `
            <div id="print-area">
                <center><h2>TRIZON IMPORTS - ORDEM DE DESPACHO</h2></center>
                <hr>
                <p><b>EMPRESA/CLIENTE:</b> ${cli}</p>
                <p><b>DATA:</b> ${new Date().toLocaleDateString()}</p>
                <table width="100%" border="1" style="border-collapse:collapse">
                    <thead><tr><th>SKU</th><th>ITEM</th><th>QTD</th><th>UNIT</th><th>TOTAL</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`, `<button onclick="window.print()">IMPRIMIR</button>`);
    }
};

const Estoque = {
    filter(q) {
        const b = document.getElementById('e-body'); b.innerHTML = "";
        const isAdminEstoque = (App.user.level === 'admin' || App.user.level === 'estoque');
        for(let id in App.db.estoque) {
            let p = App.db.estoque[id];
            if(p.nome.toLowerCase().includes(q.toLowerCase()) || p.cod.includes(q)) {
                b.innerHTML += `
                <tr>
                    <td>${p.cod}</td><td>${p.nome}</td>
                    ${isAdminEstoque ? `<td>${p.custo}</td>` : ''}
                    <td>${p.varejo}</td><td>${p.atacado}</td><td>${p.qtd}</td>
                    <td>
                        ${isAdminEstoque ? `<button onclick="Estoque.modal('${id}')">ED</button> <button onclick="Estoque.del('${id}')">X</button>` : '-'}
                    </td>
                </tr>`;
            }
        }
    },

    modal(id) {
        let p = id ? App.db.estoque[id] : {cod:'', nome:'', custo:0, varejo:0, atacado:0, qtd:0};
        UI.modal("GERENCIAR PRODUTO", `
            <label>CÓDIGO (OU BRANCO):</label><input id="ed-cod" value="${p.cod}" class="full input-win">
            <label>NOME:</label><input id="ed-nome" value="${p.nome}" class="full input-win">
            <div class="grid-2">
                <label>CUSTO:</label><input id="ed-c" value="${p.custo}" class="input-win">
                <label>SALDO:</label><input id="ed-q" value="${p.qtd}" class="input-win">
                <label>VAREJO:</label><input id="ed-v" value="${p.varejo}" class="input-win">
                <label>ATACADO:</label><input id="ed-a" value="${p.atacado}" class="input-win">
            </div>
        `, `<button class="win-btn btn-green" onclick="Estoque.save('${id||''}')">SALVAR</button>`);
    },

    async save(id) {
        const cod = document.getElementById('ed-cod').value || Math.floor(1000+Math.random()*9000).toString();
        const data = { cod, nome: document.getElementById('ed-nome').value, custo: document.getElementById('ed-c').value, varejo: document.getElementById('ed-v').value, atacado: document.getElementById('ed-a').value, qtd: document.getElementById('ed-q').value };
        await fetch(`${DB_URL}estoque/${id || Date.now()}.json`, {method:'PUT', body: JSON.stringify(data)});
        UI.closeModal(); Nav.to('estoque');
    },

    async del(id) { if(confirm("Excluir item?")) { await fetch(`${DB_URL}estoque/${id}.json`, {method:'DELETE'}); Nav.to('estoque'); } },

    report() {
        let r = "PRODUTOS PARA REPOSIÇÃO:\n";
        for(let id in App.db.estoque) if(App.db.estoque[id].qtd < 5) r += `- ${App.db.estoque[id].nome} (Saldo: ${App.db.estoque[id].qtd})\n`;
        alert(r);
    }
};

const Dash = {
    filter(q) {
        const b = document.getElementById('d-body'); b.innerHTML = "";
        let hoje = 0, mes = 0, dt = new Date().toLocaleDateString();
        for(let id in App.db.faturados) {
            let f = App.db.faturados[id];
            if(f.dataFat === dt) hoje += parseFloat(f.total);
            mes += parseFloat(f.total);
            if(f.cliente.toLowerCase().includes(q.toLowerCase()) || f.dataFat.includes(q) || (f.doc && f.doc.includes(q))) {
                b.innerHTML += `<tr onclick="Dash.abrir('${id}')" style="cursor:pointer"><td>#${id.slice(-5)}</td><td>${f.dataFat}</td><td>${f.cliente}<br><small>${f.doc||''}</small></td><td>R$ ${f.total}</td><td>${f.vendedor}</td></tr>`;
            }
        }
        document.getElementById('dash-hoje').innerText = "R$ " + hoje.toFixed(2);
        document.getElementById('dash-mes').innerText = "R$ " + mes.toFixed(2);
    },

    abrir(id) {
        const f = App.db.faturados[id];
        let rows = ""; f.itens.forEach(it => rows += `<tr><td>${it.sku}</td><td>${it.nome}</td><td>${it.qtd}</td><td>R$ ${it.prc}</td><td>R$ ${(it.qtd*it.prc).toFixed(2)}</td></tr>`);
        UI.modal(`NOTA #${id.slice(-5)}`, `
            <div id="print-area">
                <center><h2>TRIZON IMPORTS & SERVICES</h2></center>
                <p><b>CLIENTE:</b> ${f.cliente} | <b>DOC:</b> ${f.doc || '---'}</p>
                <p><b>ENDEREÇO:</b> ${f.end || '---'}</p>
                <table width="100%" border="1" style="border-collapse:collapse">
                    <thead><tr><th>SKU</th><th>ITEM</th><th>QTD</th><th>UNIT</th><th>TOTAL</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
                <h3 align="right">TOTAL: R$ ${f.total}</h3>
                <p>PGTO: ${f.pgto} | VENDEDOR: ${f.vendedor}</p>
            </div>`, `
            <button onclick="window.print()">IMPRIMIR</button>
            <button class="btn-red" onclick="Dash.excluir('${id}')">ESTORNAR ESTOQUE E EXCLUIR</button>`);
    },

    async excluir(id) {
        if(!confirm("A venda será deletada e os produtos voltarão ao estoque. Confirmar?")) return;
        const f = App.db.faturados[id];
        for(let it of f.itens) {
            let pr = App.db.estoque[it.id_db];
            if(pr) await fetch(`${DB_URL}estoque/${it.id_db}/qtd.json`, {method:'PUT', body: (parseInt(pr.qtd) + parseInt(it.qtd))});
        }
        await fetch(`${DB_URL}faturados/${id}.json`, {method:'DELETE'});
        UI.closeModal(); Nav.to('dashboard');
    }
};

const UI = {
    startClock() { setInterval(() => document.getElementById('clock').innerText = new Date().toLocaleTimeString(), 1000); },
    modal(t, b, f) { document.getElementById('modal-title').innerText = t; document.getElementById('modal-body').innerHTML = b; document.getElementById('modal-footer').innerHTML = f; document.getElementById('modal-sys').style.display = 'flex'; },
    closeModal() { document.getElementById('modal-sys').style.display = 'none'; }
};