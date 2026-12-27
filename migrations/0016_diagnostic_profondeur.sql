-- Diagnostic : profondeur du questionnaire rempli (express = 15 questions, approfondi = 30).
-- Les diagnostics déjà enregistrés restent « express ».
alter table diagnostics_auto add column profondeur text not null default 'express';
