const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
require('dotenv').config();
const destino = process.argv[2];
if (!destino) throw new Error('Informe um diretorio externo para o backup.');
const raiz = path.resolve(destino);
const projeto = path.resolve(__dirname, '../..');
if (raiz === projeto || raiz.startsWith(projeto + path.sep)) throw new Error('Use um diretorio fora do projeto.');
const pasta = path.join(raiz, 'organizador-' + new Date().toISOString().replace(/[:.]/g,'-'));
fs.mkdirSync(pasta,{recursive:true});
const banco = process.env.MYSQL_ADDON_DB || process.env.DB_NAME;
const usuario = process.env.MYSQL_ADDON_USER || process.env.DB_USER;
const host = process.env.MYSQL_ADDON_HOST || process.env.DB_HOST;
if (!banco || !usuario || !host) throw new Error('Configuracao do banco incompleta.');
const arquivo = fs.openSync(path.join(pasta,'banco.sql'),'wx');
let resultado;
try {
    resultado = spawnSync(process.env.MYSQLDUMP_PATH || 'mysqldump', ['--host='+host,'--port='+(process.env.MYSQL_ADDON_PORT || 3306),'--user='+usuario,'--single-transaction','--quick','--hex-blob','--',banco], {env:{...process.env,MYSQL_PWD:process.env.MYSQL_ADDON_PASSWORD || process.env.DB_PASSWORD || ''},stdio:['ignore',arquivo,'inherit']});
} finally {fs.closeSync(arquivo);}
if (resultado.error || resultado.status !== 0) throw new Error('Falha no dump. Backup incompleto: '+pasta);
fs.cpSync(path.join(projeto,'backend','uploads'),path.join(pasta,'uploads'),{recursive:true,errorOnExist:true,force:false});
fs.writeFileSync(path.join(pasta,'CONCLUIDO'),new Date().toISOString());
console.log(pasta);