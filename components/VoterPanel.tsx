"use client"

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from 'react';

type TxHash = `0x${string}`;
type Proposal = { id: bigint; description: string; voteCount: bigint };

type Props = {
    status: number;
    proposals: Proposal[];
    hasVoted: boolean;
    proposalsByVoter?: bigint;
    addProposalAction: (desc: string) => Promise<TxHash>;
    voteAction: (id: bigint) => Promise<TxHash>;
    winningProposalID?: bigint;
}

export default function VoterPanel({
   status,
   proposals,
   hasVoted,
   proposalsByVoter,
   addProposalAction,
   voteAction,
   winningProposalID,
}: Props) {
    const [desc, setDesc] = useState('');
    const [choice, setChoice] = useState<string>("");
    const [submitting, setSubmitting] = useState(false);
    const [voting, setVoting] = useState(false);

    const [usedCount, setUsedCount] = useState<bigint>(proposalsByVoter ?? 0n);
    useEffect(() => setUsedCount(proposalsByVoter ?? 0n), [proposalsByVoter]);

    const [voted, setVoted] = useState<boolean>(hasVoted);
    useEffect(() => setVoted(hasVoted), [hasVoted]);

    const canSubmitProposal = status === 1 && usedCount < 3n;
    const canVote   = status === 3 && !hasVoted;

    const runAddProposal = async () => {
        try {
            setSubmitting(true);
            const hash = await addProposalAction(desc.trim());
            toast.success("Proposal submitted", { description: hash });
            setDesc("");
            setUsedCount((c) => c + 1n);
        } catch (e) {
            toast.error("Error", { description: "Tx failed" });
        } finally {
            setSubmitting(false);
        }
    };

    const runVote = async () => {
        try {
            if (!choice || !canVote) return;
            setVoting(true);
            const hash = await voteAction(BigInt(choice));
            toast.success("Vote sent", { description: hash });
            setVoted(true);
            setChoice("");
        } catch (e) {
            toast.error("Error", { description: "Tx failed" });
        } finally {
            setVoting(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Dashboard</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Submit Proposal */}
                {canSubmitProposal && (
                    <div className="space-y-2">
                        <div className="font-semibold">Submit proposal</div>
                        <div className="flex gap-2">
                            <Input
                                placeholder="Your idea (≤ 200 chars)"
                                value={desc}
                                onChange={(e) => setDesc(e.target.value)}
                                disabled={submitting || usedCount >= 3n}
                            />
                            <Button
                                disabled={submitting || !desc.trim().length || desc.trim().length > 200 || usedCount >= 3n}
                                onClick={runAddProposal}
                            >
                                {submitting ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : null}
                                Submit
                            </Button>
                        </div>
                        <div className="text-xs text-muted-foreground">
                            Used: {(usedCount.toString()).toString()}/3
                        </div>
                    </div>
                )}

                {status === 1 && usedCount >= 3n && (
                    <div className="text-sm text-muted-foreground">You reached the 3 proposals limit.</div>
                )}

                {/* Vote */}
                {canVote && (
                    <div className="space-y-2">
                        <div className="font-semibold">Vote</div>
                        <div className="flex gap-2">
                            <Select value={choice} onValueChange={setChoice} disabled={voting || !canVote}>
                                <SelectTrigger className="w-80">
                                    <SelectValue placeholder="Select proposal" />
                                </SelectTrigger>
                                <SelectContent>
                                    {proposals.map((p) => (
                                        <SelectItem key={p.id.toString()} value={p.id.toString()}>
                                            #{p.id.toString()} — {p.description} ({p.voteCount.toString()})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button disabled={voting || !choice || !canVote} onClick={runVote}>
                                {voting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Vote
                            </Button>
                        </div>
                    </div>
                )}

                {status === 3 && voted && (
                    <div className="text-sm text-muted-foreground">You have already voted.</div>
                )}

                {/* Public Result */}
                {status === 5 && (
                    <div className="space-y-1">
                        <div className="font-semibold">Result</div>
                        {winningProposalID !== undefined ? (
                            <div>Winner: #{winningProposalID.toString()}</div>
                        ) : (
                            <div className="text-muted-foreground text-sm">
                                Available after tally.
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}