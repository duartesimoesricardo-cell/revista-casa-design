// Configuração do Supabase — altere aqui quando quiser trocar de projeto/banco
const SUPABASE_CONFIG = {
    url: 'https://exqoqahpnkispwznmutl.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV4cW9xYWhwbmtpc3B3em5tdXRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxMzk2NTYsImV4cCI6MjEwNzcxNTY1Nn0.0qNqoQ-l19BCc_HQikD_vqnQ9Mvvkj6Naj_PqkpTM-s',
    profilesTable: 'profiles'
};

const supabaseClient = supabase.createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.anonKey
);