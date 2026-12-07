const test = require('node:test');
const assert = require('node:assert/strict');
const criar = require('../middleware/permissoes');
const pastas = [{id:1,usuario_id:10,pasta_pai_id:null},{id:2,usuario_id:10,pasta_pai_id:1}];
const pool = { async query(sql, args) {
    if (sql.includes('FROM pastas WHERE')) return [pastas.filter(p => p.id == args[0])];
    if (sql.includes('FROM compartilhamentos WHERE')) return [args[0] == 1 && args[1] == 20 ? [{permissao:'visualizar'}] : []];
    if (sql.includes('FROM arquivos WHERE')) return [[{id:3,usuario_id:10,pasta_id:2}]];
    throw new Error(sql);
}};
const p = criar(pool);
async function executar(guard, req) {
    let status = 200;
    const res = {status(n) {status=n;return this;},json(){}};
    await guard(req,res,()=>{});
    return status;
}
test('proprietario e compartilhamento herdado', async () => {
    assert.equal(await p.pasta(2,10),'proprietario');
    assert.equal(await p.pasta(2,20),'visualizar');
    assert.equal(await p.pasta(2,30),null);
});
test('usuario nao consulta outra conta', async () => {
    assert.equal(await executar(p.usuario('id'),{params:{id:10},usuario:{id:20}}),403);
});
test('leitor nao edita e terceiro nao baixa', async () => {
    const req={params:{id:3,nome:'arquivo.pdf'},usuario:{id:20,tipo:'user'}};
    assert.equal(await executar(p.arquivoGuard('ler'),req),200);
    assert.equal(await executar(p.arquivoGuard('editar'),req),403);
    assert.equal(await executar(p.download,{...req,usuario:{id:30,tipo:'user'}}),403);
});