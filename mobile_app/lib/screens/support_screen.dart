import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/api_client.dart';
import '../core/theme.dart';
import '../widgets/status_chip.dart';

class SupportScreen extends ConsumerStatefulWidget {
  const SupportScreen({super.key});

  @override
  ConsumerState<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends ConsumerState<SupportScreen> {
  List<dynamic> _tickets = [];
  bool _loading = false;

  final _subjectCtrl = TextEditingController();
  final _msgCtrl = TextEditingController();
  String _priority = 'Medium';
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _fetchTickets();
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _fetchTickets() async {
    setState(() => _loading = true);
    try {
      final res = await apiClient.dio.get('/support');
      setState(() => _tickets = res.data['data'] as List? ?? []);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed to load tickets: $e')));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitTicket() async {
    if (_subjectCtrl.text.trim().isEmpty || _msgCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Please fill in all fields')));
      return;
    }
    setState(() => _submitting = true);
    try {
      await apiClient.dio.post('/support', data: {
        'subject': _subjectCtrl.text.trim(),
        'message': _msgCtrl.text.trim(),
        'priority': _priority,
        'channel': 'app',
      });
      if (mounted) {
        Navigator.pop(context);
        _subjectCtrl.clear();
        _msgCtrl.clear();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Support ticket submitted! We\'ll respond within 24 hours.'), backgroundColor: Colors.green),
        );
        _fetchTickets();
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _showNewTicketSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: const BoxDecoration(
            color: InterioXColors.surfaceWhite,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('New Support Ticket', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
              const SizedBox(height: 16),
              TextField(
                controller: _subjectCtrl,
                decoration: _inputDecor('Subject'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _msgCtrl,
                maxLines: 4,
                decoration: _inputDecor('Describe your issue...'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _priority,
                decoration: _inputDecor('Priority'),
                items: ['Low', 'Medium', 'High', 'Urgent']
                    .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                    .toList(),
                onChanged: (v) => setState(() => _priority = v!),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _submitting ? null : _submitTicket,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: InterioXColors.charcoal,
                    foregroundColor: InterioXColors.mutedGold,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: _submitting
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: InterioXColors.mutedGold))
                      : const Text('Submit Ticket', style: TextStyle(fontWeight: FontWeight.bold)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  InputDecoration _inputDecor(String label) => InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: InterioXColors.neutralGrey),
        filled: true,
        fillColor: InterioXColors.warmIvory,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: InterioXColors.mutedGold),
        ),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
              child: Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Support', style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                        Text('We\'re here to help', style: TextStyle(color: InterioXColors.neutralGrey, fontSize: 13)),
                      ],
                    ),
                  ),
                  IconButton(onPressed: _fetchTickets, icon: const Icon(Icons.refresh, color: InterioXColors.mutedGold)),
                ],
              ),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: InterioXColors.mutedGold))
                  : _tickets.isEmpty
                      ? _emptyState()
                      : RefreshIndicator(
                          color: InterioXColors.mutedGold,
                          onRefresh: _fetchTickets,
                          child: ListView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                            itemCount: _tickets.length,
                            itemBuilder: (_, i) => _TicketCard(ticket: _tickets[i] as Map<String, dynamic>),
                          ),
                        ),
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showNewTicketSheet,
        backgroundColor: InterioXColors.charcoal,
        foregroundColor: InterioXColors.mutedGold,
        icon: const Icon(Icons.add),
        label: const Text('New Ticket'),
      ),
    );
  }

  Widget _emptyState() => Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.headset_mic_outlined, size: 64, color: InterioXColors.mutedGold.withValues(alpha: 0.5)),
            const SizedBox(height: 16),
            const Text('No Support Tickets', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
            const SizedBox(height: 8),
            const Text('Need help? Create your first ticket.', style: TextStyle(color: InterioXColors.neutralGrey)),
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _showNewTicketSheet,
              style: ElevatedButton.styleFrom(backgroundColor: InterioXColors.charcoal, foregroundColor: InterioXColors.mutedGold),
              child: const Text('Create Ticket'),
            ),
          ],
        ),
      );
}

class _TicketCard extends StatelessWidget {
  final Map<String, dynamic> ticket;
  const _TicketCard({required this.ticket});

  @override
  Widget build(BuildContext context) {
    final priority = ticket['priority'] as String? ?? 'Medium';
    final priorityColor = priority == 'Urgent'
        ? Colors.red
        : priority == 'High'
            ? Colors.orange
            : priority == 'Low'
                ? Colors.green
                : Colors.blue;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: InterioXColors.surfaceWhite,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 8, offset: const Offset(0, 2))],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    ticket['subject'] as String? ?? 'Support Request',
                    style: const TextStyle(fontWeight: FontWeight.bold, color: InterioXColors.charcoal, fontSize: 15),
                  ),
                ),
                StatusChip(status: ticket['status'] as String? ?? 'Open'),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              ticket['message'] as String? ?? '',
              style: const TextStyle(color: InterioXColors.neutralGrey, fontSize: 13),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: priorityColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(priority, style: TextStyle(color: priorityColor, fontSize: 11, fontWeight: FontWeight.bold)),
                ),
                const Spacer(),
                Text(
                  ticket['ticketNumber'] as String? ?? '',
                  style: const TextStyle(fontSize: 11, color: InterioXColors.neutralGrey),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

