import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../core/api_client.dart';
import '../core/theme.dart';
import '../providers/auth_provider.dart';
import '../widgets/ix_card.dart';

class HomeDashboardScreen extends ConsumerStatefulWidget {
  const HomeDashboardScreen({super.key});

  @override
  ConsumerState<HomeDashboardScreen> createState() =>
      _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends ConsumerState<HomeDashboardScreen> {
  Map<String, dynamic>? _dashboardData;
  Map<String, dynamic>? _recentProject;
  bool _loadingDash = false;
  String? _dashboardError;

  @override
  void initState() {
    super.initState();
    _fetchDashboard();
    ref.read(authProvider.notifier).checkAuth();
  }

  Future<void> _fetchDashboard() async {
    setState(() {
      _loadingDash = true;
      _dashboardError = null;
    });
    try {
      final responses = await Future.wait([
        apiClient.dio.get('/me/summary'),
        apiClient.dio.get('/projects'),
      ]);
      final summary = responses[0].data['data'];
      final rawProjects = responses[1].data['data'];
      final projects = rawProjects is List
          ? rawProjects
              .whereType<Map>()
              .map((project) => Map<String, dynamic>.from(project))
              .toList()
          : <Map<String, dynamic>>[];
      final activeProjects = projects.where((project) {
        final status = project['status']?.toString().toLowerCase();
        return status != 'completed' && status != 'cancelled';
      }).toList();

      if (!mounted) return;
      setState(() {
        _dashboardData =
            summary is Map<String, dynamic> ? summary : <String, dynamic>{};
        _recentProject = activeProjects.isNotEmpty
            ? activeProjects.first
            : (projects.isNotEmpty ? projects.first : null);
      });
    } catch (e) {
      if (mounted) setState(() => _dashboardError = apiError(e));
    } finally {
      if (mounted) setState(() => _loadingDash = false);
    }
  }

  static const _quickActions = [
    {
      'icon': Icons.folder_open_outlined,
      'label': 'My Projects',
      'route': '/projects',
      'color': 0xFF5C8DBC
    },
    {
      'icon': Icons.calendar_month_outlined,
      'label': 'Book a Service',
      'route': '/booking',
      'color': 0xFF6BBF8E
    },
    {
      'icon': Icons.receipt_long_outlined,
      'label': 'Quotations',
      'route': '/quotations',
      'color': 0xFFC28A5F
    },
    {
      'icon': Icons.support_agent_outlined,
      'label': 'Get Support',
      'route': '/support',
      'color': 0xFF4DABB0
    },
  ];

  static const _popularServices = [
    {
      'name': 'Modular Kitchen',
      'icon': Icons.kitchen_outlined,
      'range': '₹1.5L – ₹5L'
    },
    {
      'name': 'Wardrobe',
      'icon': Icons.checkroom_outlined,
      'range': '₹40K – ₹1.5L'
    },
    {
      'name': 'Painting',
      'icon': Icons.format_paint_outlined,
      'range': '₹15K – ₹80K'
    },
    {'name': 'Lighting', 'icon': Icons.light_outlined, 'range': '₹20K – ₹1L'},
  ];

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final firstName = user?.name.trim().split(' ').first ?? 'there';
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'Good morning'
        : (hour < 17 ? 'Good afternoon' : 'Good evening');

    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      body: SafeArea(
        child: RefreshIndicator(
          color: InterioXColors.mutedGold,
          onRefresh: _fetchDashboard,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 32),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(greeting,
                            style: const TextStyle(
                                fontSize: 13,
                                color: InterioXColors.neutralGrey)),
                        const SizedBox(height: 3),
                        Text(
                          firstName,
                          style: Theme.of(context)
                              .textTheme
                              .headlineSmall
                              ?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: InterioXColors.charcoal,
                              ),
                        ),
                      ],
                    ),
                  ),
                  IconButton.filledTonal(
                    onPressed: () => context.go('/profile'),
                    style: IconButton.styleFrom(
                      backgroundColor: InterioXColors.surfaceWhite,
                      foregroundColor: InterioXColors.charcoal,
                    ),
                    icon: const Icon(Icons.person_outline),
                    tooltip: 'Profile',
                  ),
                ],
              ),
              const SizedBox(height: 20),
              if (_loadingDash && _dashboardData == null)
                const LinearProgressIndicator(
                    color: InterioXColors.mutedGold, minHeight: 2),
              if (_dashboardError != null) ...[
                const SizedBox(height: 12),
                IxCard(
                  color: const Color(0xFFFFF6F2),
                  child: Row(
                    children: [
                      const Icon(Icons.cloud_off_outlined,
                          color: Color(0xFFC2553D)),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          _dashboardError!,
                          style: const TextStyle(
                              fontSize: 12, color: InterioXColors.charcoal),
                        ),
                      ),
                      TextButton(
                          onPressed: _fetchDashboard,
                          child: const Text('Retry')),
                    ],
                  ),
                ),
              ],
              if (_dashboardData != null) ...[
                const SizedBox(height: 18),
                Row(
                  children: [
                    _statCard(
                        'Projects',
                        '${_dashboardData!['activeProjects'] ?? 0}',
                        Icons.home_work_outlined),
                    const SizedBox(width: 10),
                    _statCard(
                        'Bookings',
                        '${_dashboardData!['pendingBookings'] ?? 0}',
                        Icons.event_note_outlined),
                    const SizedBox(width: 10),
                    _statCard(
                        'Quotes',
                        '${_dashboardData!['pendingQuotations'] ?? 0}',
                        Icons.description_outlined),
                  ],
                ),
              ],
              const SizedBox(height: 22),
              _buildAiBanner(context),
              const SizedBox(height: 26),
              _sectionHeading('Your projects',
                  actionLabel: 'View all',
                  onAction: () => context.go('/projects')),
              const SizedBox(height: 12),
              if (_recentProject != null)
                _buildProjectCard(context, _recentProject!)
              else
                _buildEmptyProjectCard(context),
              const SizedBox(height: 26),
              _sectionHeading('Quick actions'),
              const SizedBox(height: 12),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _quickActions.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 2.45,
                ),
                itemBuilder: (context, index) {
                  final action = _quickActions[index];
                  final color = Color(action['color'] as int);
                  return IxCard(
                    onTap: () => context.go(action['route'] as String),
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Row(
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                              color: color.withValues(alpha: 0.13),
                              borderRadius: BorderRadius.circular(12)),
                          child: Icon(action['icon'] as IconData,
                              size: 20, color: color),
                        ),
                        const SizedBox(width: 9),
                        Expanded(
                          child: Text(
                            action['label'] as String,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: InterioXColors.charcoal),
                          ),
                        ),
                        const Icon(Icons.chevron_right,
                            size: 18, color: InterioXColors.neutralGrey),
                      ],
                    ),
                  );
                },
              ),
              const SizedBox(height: 26),
              _sectionHeading('Popular services',
                  actionLabel: 'Book now',
                  onAction: () => context.go('/booking')),
              const SizedBox(height: 12),
              SizedBox(
                height: 126,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _popularServices.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (context, index) {
                    final service = _popularServices[index];
                    return IxCard(
                      onTap: () => context.go('/booking'),
                      padding: const EdgeInsets.all(14),
                      child: SizedBox(
                        width: 128,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(service['icon'] as IconData,
                                color: InterioXColors.mutedGold, size: 23),
                            const Spacer(),
                            Text(
                              service['name'] as String,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                  color: InterioXColors.charcoal),
                            ),
                            const SizedBox(height: 3),
                            Text(service['range'] as String,
                                style: const TextStyle(
                                    fontSize: 10,
                                    color: InterioXColors.neutralGrey)),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAiBanner(BuildContext context) {
    return Material(
      color: InterioXColors.charcoal,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => context.go('/ai-studio'),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'AI ROOM DESIGN',
                      style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.1,
                          color: InterioXColors.mutedGold),
                    ),
                    const SizedBox(height: 9),
                    const Text(
                      'See your room in a new light',
                      style: TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Upload a photo and explore design ideas made for your space.',
                      style: TextStyle(
                          color: Colors.white70, fontSize: 12, height: 1.4),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: const [
                        Text('Try AI Designer',
                            style: TextStyle(
                                color: InterioXColors.mutedGold,
                                fontSize: 12,
                                fontWeight: FontWeight.bold)),
                        SizedBox(width: 6),
                        Icon(Icons.arrow_forward,
                            color: InterioXColors.mutedGold, size: 15),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Container(
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(16)),
                child: const Icon(Icons.auto_awesome,
                    color: InterioXColors.mutedGold, size: 27),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProjectCard(BuildContext context, Map<String, dynamic> project) {
    final progress = ((project['progressPercentage'] ??
                project['progressPercent']) as num? ??
            0)
        .toDouble()
        .clamp(0, 100);
    final title = project['title']?.toString() ?? 'Interior project';
    final status = project['status']?.toString() ?? 'New Enquiry';
    return IxCard(
      onTap: () => context.go('/projects'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: InterioXColors.charcoal)),
              ),
              const Icon(Icons.arrow_outward,
                  size: 17, color: InterioXColors.neutralGrey),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [project['roomType'], project['projectCode'], status]
                .where((value) => value != null && '$value'.isNotEmpty)
                .join(' • '),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
                fontSize: 11, color: InterioXColors.neutralGrey),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Project progress',
                  style: TextStyle(
                      fontSize: 11, color: InterioXColors.neutralGrey)),
              Text('${progress.round()}%',
                  style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: InterioXColors.charcoal)),
            ],
          ),
          const SizedBox(height: 7),
          ClipRRect(
            borderRadius: BorderRadius.circular(5),
            child: LinearProgressIndicator(
                value: progress / 100,
                minHeight: 6,
                color: InterioXColors.mutedGold,
                backgroundColor: InterioXColors.warmIvory),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyProjectCard(BuildContext context) {
    return IxCard(
      child: Row(
        children: [
          const Icon(Icons.home_work_outlined,
              color: InterioXColors.mutedGold, size: 28),
          const SizedBox(width: 12),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('No projects yet',
                    style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: InterioXColors.charcoal)),
                SizedBox(height: 3),
                Text('Book a consultation to get started.',
                    style: TextStyle(
                        fontSize: 12, color: InterioXColors.neutralGrey)),
              ],
            ),
          ),
          TextButton(
              onPressed: () => context.go('/booking'),
              child: const Text('Book')),
        ],
      ),
    );
  }

  Widget _sectionHeading(String title,
      {String? actionLabel, VoidCallback? onAction}) {
    return Row(
      children: [
        Expanded(
            child: Text(title,
                style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: InterioXColors.charcoal))),
        if (actionLabel != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(
                foregroundColor: InterioXColors.mutedGold,
                padding: const EdgeInsets.symmetric(horizontal: 4)),
            child: Text(actionLabel,
                style:
                    const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          ),
      ],
    );
  }

  Widget _statCard(String label, String value, IconData icon) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 13),
        decoration: BoxDecoration(
          color: InterioXColors.surfaceWhite,
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 19, color: InterioXColors.mutedGold),
            const SizedBox(height: 8),
            Text(value,
                style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.bold,
                    color: InterioXColors.charcoal)),
            const SizedBox(height: 2),
            Text(label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    fontSize: 10, color: InterioXColors.neutralGrey)),
          ],
        ),
      ),
    );
  }
}
