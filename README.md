# SITE-DE-CARRO

MotorNews é um arquivo independente sobre o Honda S2000. O simulador usa
valores locais e não recebe dados de um veículo nem exige uma conta.
O registro opcional em nuvem usa Firebase Authentication e Firestore. A SDK
é carregada ao enviar o formulário de acesso, não ao abrir a página ou usar
o simulador. Não envie credenciais ou dados pessoais reais.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra <http://127.0.0.1:8000/s2k_engineering_terminal.html>. Não é necessário
compilar. Os estilos e a ilustração são locais. Os links de mídia externa
ficam no arquivo de origem e não carregam automaticamente.

Para revisar, confira a seção ativa no desktop e no menu móvel, incluindo
ao navegar pelo arquivo AP1/AP2. Teste o simulador sem internet e use mocks
do Firebase para verificar os formulários sem enviar dados reais.
