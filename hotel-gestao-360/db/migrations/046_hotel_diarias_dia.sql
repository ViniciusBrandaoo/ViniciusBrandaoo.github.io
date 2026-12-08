-- Valor de cada noite da reserva, como o Faturamento Analítico do DataHotel lançou ({"2026-11-13": 21000, ...}).
-- Serve para cobrar só as noites que o hóspede usou quando a saída real é antes da saída do sistema
-- (diárias que "rodaram" depois que o hóspede foi embora).
ALTER TABLE hotel_hospedagens ADD COLUMN IF NOT EXISTS diarias_dia jsonb;
