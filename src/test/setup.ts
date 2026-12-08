/// <reference types="node" />
// Fuso horário negativo (UTC-5): garante que os testes de datas detetam o bug
// de new Date('yyyy-MM-dd'), que em fuso negativo cai no mês ANTERIOR.
// Tem de correr antes do import dos módulos testados (setupFiles do Vitest).
process.env.TZ = 'America/New_York';
