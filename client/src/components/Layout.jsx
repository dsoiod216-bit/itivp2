import { Outlet } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Button, Container, Box } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import QuizIcon from '@mui/icons-material/Quiz';
import { Link } from 'react-router-dom';

export default function Layout({ user, onLogout }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: '#f4f5f7' }}>
      {/* Верхнее меню */}
      <AppBar position="sticky" elevation={1} sx={{ background: '#fff', color: '#1e293b' }}>
        <Toolbar>
          <QuizIcon sx={{ color: '#4f46e5', mr: 1, fontSize: 28 }} />
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700 }}>
            Платформа тестирования
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" sx={{ color: '#64748b' }}>
              {user.email} <strong>({user.role})</strong>
            </Typography>
            <Button color="inherit" component={Link} to="/profile" sx={{ color: '#4f46e5', fontWeight: 'bold' }}>
             Мой профиль
            </Button>
            <Button 
              variant="outlined" 
              color="error" 
              size="small" 
              startIcon={<LogoutIcon />}
              onClick={onLogout}
              sx={{ borderRadius: 2 }}
            >
              Выйти
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Контент страниц */}
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
        {/* Outlet - это то место, куда React Router будет вставлять текущую страницу (TestList и др.) */}
        <Outlet context={{ user }} />
      </Container>
    </Box>
  );
}