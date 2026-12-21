-- Site da Igreja — estrutura do banco (produtos, pedidos, doações, mural, orações)
CREATE TABLE produtos (id SERIAL PRIMARY KEY, nome TEXT, preco NUMERIC(10,2));
CREATE TABLE pedidos (id SERIAL PRIMARY KEY, cliente TEXT, whatsapp TEXT, total NUMERIC(10,2), status TEXT, criado_em TIMESTAMPTZ DEFAULT now());
CREATE TABLE doacoes (id SERIAL PRIMARY KEY, nome TEXT, valor NUMERIC(10,2), confirmado BOOLEAN DEFAULT false, criado_em TIMESTAMPTZ DEFAULT now());
CREATE TABLE mural (id SERIAL PRIMARY KEY, nome TEXT, foto TEXT, aprovado BOOLEAN DEFAULT false);
CREATE TABLE pedidos_oracao (id SERIAL PRIMARY KEY, nome TEXT, cidade TEXT, intencao TEXT, criado_em TIMESTAMPTZ DEFAULT now());
