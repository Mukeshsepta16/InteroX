import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/register_screen.dart';
import 'screens/home_screen.dart';
import 'screens/ai_designer_screen.dart';
import 'screens/repairs_screen.dart';
import 'screens/portfolio_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/my_projects_screen.dart';
import 'screens/booking_screen.dart';
import 'screens/quotations_screen.dart';
import 'screens/inspiration_screen.dart';
import 'screens/support_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: InterioXApp()));
}

final _rootNavigatorKey = GlobalKey<NavigatorState>();
final _shellNavigatorKey = GlobalKey<NavigatorState>();

GoRouter _buildRouter(WidgetRef ref) {
  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/',
    redirect: (context, state) async {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('access_token') ?? '';
      final isAuth = token.isNotEmpty;
      final isLoginRoute = state.matchedLocation == '/login' || state.matchedLocation == '/register';
      if (!isAuth && !isLoginRoute) return '/login';
      if (isAuth && isLoginRoute) return '/';
      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
      ShellRoute(
        navigatorKey: _shellNavigatorKey,
        builder: (context, state, child) => MainShellScreen(child: child),
        routes: [
          GoRoute(path: '/', builder: (_, __) => const HomeDashboardScreen()),
          GoRoute(path: '/ai-studio', builder: (_, state) {
            final extra = state.extra as Map<String, dynamic>?;
            return AiDesignerScreen(
              preselectedStyle: extra?['style'],
              referenceImageUrl: extra?['referenceImageUrl'],
            );
          }),
          GoRoute(path: '/services', builder: (_, __) => const RepairsMarketplaceScreen()),
          GoRoute(path: '/portfolio', builder: (_, __) => const PortfolioGalleryScreen()),
          GoRoute(path: '/profile', builder: (_, __) => const CustomerProfileScreen()),
          GoRoute(path: '/projects', builder: (_, __) => const MyProjectsScreen()),
          GoRoute(path: '/booking', builder: (_, state) {
            final extra = state.extra as Map<String, dynamic>?;
            return BookingScreen(prefilledData: extra);
          }),
          GoRoute(path: '/quotations', builder: (_, __) => const QuotationsScreen()),
          GoRoute(path: '/inspirations', builder: (_, __) => const InspirationScreen()),
          GoRoute(path: '/support', builder: (_, __) => const SupportScreen()),
        ],
      ),
    ],
  );
}

class InterioXApp extends ConsumerWidget {
  const InterioXApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = _buildRouter(ref);
    return MaterialApp.router(
      title: 'InterioX',
      debugShowCheckedModeBanner: false,
      theme: buildInterioXTheme(),
      routerConfig: router,
    );
  }
}

class MainShellScreen extends ConsumerStatefulWidget {
  final Widget child;
  const MainShellScreen({super.key, required this.child});

  @override
  ConsumerState<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends ConsumerState<MainShellScreen> {
  int _currentIndex = 0;

  static const _routes = ['/', '/ai-studio', '/services', '/portfolio', '/profile'];

  void _onTabTapped(int index) {
    setState(() => _currentIndex = index);
    GoRouter.of(context).go(_routes[index]);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: widget.child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _currentIndex,
        backgroundColor: InterioXColors.surfaceWhite,
        indicatorColor: InterioXColors.mutedGold.withValues(alpha: 0.28),
        onDestinationSelected: _onTabTapped,
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.auto_awesome_outlined),
            selectedIcon: Icon(Icons.auto_awesome),
            label: 'AI Studio',
          ),
          NavigationDestination(
            icon: Icon(Icons.handyman_outlined),
            selectedIcon: Icon(Icons.handyman),
            label: 'Services',
          ),
          NavigationDestination(
            icon: Icon(Icons.photo_library_outlined),
            selectedIcon: Icon(Icons.photo_library),
            label: 'Portfolio',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}
