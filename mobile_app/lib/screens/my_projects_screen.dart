import 'package:flutter/material.dart';
import '../core/api_client.dart';
import '../core/theme.dart';
import '../widgets/ix_card.dart';
import '../widgets/status_chip.dart';

class MyProjectsScreen extends StatefulWidget {
  const MyProjectsScreen({super.key});

  @override
  State<MyProjectsScreen> createState() => _MyProjectsScreenState();
}

class _MyProjectsScreenState extends State<MyProjectsScreen> {
  List<dynamic> _projects = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchProjects();
  }

  Future<void> _fetchProjects() async {
    setState(() { _loading = true; _error = null; });
    try {
      final res = await apiClient.dio.get('/projects');
      final raw = res.data['data'];
      setState(() => _projects = (raw is Map ? (raw['items'] ?? []) : (raw ?? [])) as List<dynamic>);
    } catch (e) {
      setState(() => _error = 'Failed to load projects: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showDetail(Map<String, dynamic> project) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: InterioXColors.warmIvory,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.7,
        maxChildSize: 0.95,
        minChildSize: 0.4,
        expand: false,
        builder: (_, ctrl) => ListView(
          controller: ctrl,
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          children: [
            Center(
              child: Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.grey[300], borderRadius: BorderRadius.circular(2))),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: Text(project['title'] ?? 'Project', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                ),
                StatusChip(status: project['status'] ?? 'pending'),
              ],
            ),
            const SizedBox(height: 6),
            Text(project['projectCode'] ?? '', style: const TextStyle(color: InterioXColors.neutralGrey, fontSize: 13)),
            const SizedBox(height: 20),
            if (project['description'] != null) ...[
              Text(project['description'], style: const TextStyle(color: InterioXColors.neutralGrey)),
              const SizedBox(height: 20),
            ],
            if (project['budget'] != null) ...[
              _infoRow('Budget', '₹${project['budget']}'),
            ],
            if (project['startDate'] != null) _infoRow('Start Date', project['startDate'].toString().split('T').first),
            if (project['endDate'] != null) _infoRow('End Date', project['endDate'].toString().split('T').first),

            // Status timeline
            const SizedBox(height: 24),
            const Text('Project Timeline', style: TextStyle(fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
            const SizedBox(height: 12),
            _statusTimeline(project['status'] ?? 'pending'),
          ],
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          SizedBox(width: 100, child: Text(label, style: const TextStyle(color: InterioXColors.neutralGrey, fontSize: 13))),
          Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w500, color: InterioXColors.charcoal, fontSize: 13))),
        ],
      ),
    );
  }

  Widget _statusTimeline(String currentStatus) {
    final stages = ['New Enquiry', 'Under Review', 'Inspection', 'Quotation', 'Approval', 'Scheduled', 'In Progress', 'Quality Check', 'Completed'];
    final currentIdx = stages.indexOf(currentStatus);
    return Column(
      children: stages.asMap().entries.map((e) {
        final done = e.key <= currentIdx;
        return Row(
          children: [
            Column(
              children: [
                Container(
                  width: 24, height: 24,
                  decoration: BoxDecoration(
                    color: done ? InterioXColors.mutedGold : Colors.grey[200],
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    done ? Icons.check : Icons.circle_outlined,
                    size: 14,
                    color: done ? InterioXColors.charcoal : Colors.grey,
                  ),
                ),
                if (e.key < stages.length - 1) Container(width: 2, height: 32, color: done ? InterioXColors.mutedGold.withValues(alpha: 0.4) : Colors.grey[200]),
              ],
            ),
            const SizedBox(width: 14),
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                e.value.replaceAll('_', ' ').toUpperCase(),
                style: TextStyle(
                  fontWeight: done ? FontWeight.bold : FontWeight.normal,
                  color: done ? InterioXColors.charcoal : InterioXColors.neutralGrey,
                  fontSize: 13,
                ),
              ),
            ),
          ],
        );
      }).toList(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      appBar: AppBar(title: const Text('My Projects')),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: InterioXColors.mutedGold))
          : _error != null
              ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.error_outline, color: Colors.red, size: 40),
                  const SizedBox(height: 10),
                  Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: InterioXColors.neutralGrey)),
                  const SizedBox(height: 14),
                  ElevatedButton(onPressed: _fetchProjects, child: const Text('Retry')),
                ]))
              : _projects.isEmpty
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(32),
                        child: Column(mainAxisSize: MainAxisSize.min, children: [
                          Icon(Icons.folder_open, size: 56, color: InterioXColors.neutralGrey),
                          SizedBox(height: 14),
                          Text('No projects yet', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                          SizedBox(height: 6),
                          Text('Your active and completed projects will appear here.', textAlign: TextAlign.center, style: TextStyle(color: InterioXColors.neutralGrey)),
                        ]),
                      ),
                    )
                  : RefreshIndicator(
                      color: InterioXColors.mutedGold,
                      onRefresh: _fetchProjects,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(20),
                        itemCount: _projects.length,
                        itemBuilder: (_, i) {
                          final p = _projects[i] as Map<String, dynamic>;
                          final progress = (p['progressPercent'] as int? ?? 0).clamp(0, 100);
                          return IxCard(
                            margin: const EdgeInsets.only(bottom: 14),
                            elevation: 2,
                            onTap: () => _showDetail(p),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(p['title'] ?? 'Project', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                                    ),
                                    StatusChip(status: p['status'] ?? 'pending'),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(p['projectCode'] ?? '', style: const TextStyle(color: InterioXColors.neutralGrey, fontSize: 12)),
                                const SizedBox(height: 14),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    const Text('Progress', style: TextStyle(fontSize: 12, color: InterioXColors.neutralGrey)),
                                    Text('$progress%', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: InterioXColors.charcoal)),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(4),
                                  child: LinearProgressIndicator(
                                    value: progress / 100,
                                    backgroundColor: InterioXColors.warmIvory,
                                    color: InterioXColors.mutedGold,
                                    minHeight: 6,
                                  ),
                                ),
                                if (p['budget'] != null) ...[
                                  const SizedBox(height: 10),
                                  Text('Budget: ₹${p['budget']}', style: const TextStyle(fontSize: 12, color: InterioXColors.neutralGrey)),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
