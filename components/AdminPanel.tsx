"use client";

import { type Address } from "viem";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner"
import { Loader2 } from "lucide-react";

import { useState } from "react";

type TxHash = `0x${string}`;
type WorkflowStatusFn =
    | "startProposalsRegistering"
    | "endProposalsRegistering"
    | "startVotingSession"
    | "endVotingSession"
    | "tallyVotes";

type Props = {
    status: number;
    winningProposalID?: bigint
    workflowStatusAction: (ws: WorkflowStatusFn) => Promise<TxHash>;
    addVoterAction: (addr: Address) => Promise<TxHash>;
}

export default function AdminPanel({ status, winningProposalID, workflowStatusAction, addVoterAction}: Props) {
    const [addr, setAddr] = useState('');
    const [pendingWorkflow, setPendingWorkflow] = useState<WorkflowStatusFn | null>(null);
    const [adding, setAdding] = useState(false);

    const runWorkflow = async (ws: WorkflowStatusFn) => {
        try {
            setPendingWorkflow(ws);
            const hash = await workflowStatusAction(ws);
            toast.success("Transaction sent", { description: hash });
        } catch (e) {
            toast.error("Error", { description: "Tx failed" });
        } finally {
            setPendingWorkflow(null);
        }
    };

    const runAddVoter = async () => {
        try {
            setAdding(true);
            const hash = await addVoterAction(addr as Address);
            toast.success("Voter added", { description: hash });
            setAddr("");
        } catch (e) {
            toast.error("Error", { description: "Tx failed" });
        } finally {
            setAdding(false);
        }
    };

    const WBtn = ({label, ws, enabled}: { label: string; ws: WorkflowStatusFn; enabled: boolean }) => (
        <Button disabled={!enabled || pendingWorkflow !== null} onClick={() => runWorkflow(ws)}>
            {pendingWorkflow === ws ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {label}
        </Button>
    );

    return (
        <div>
            <Card className="mb-8">
                <CardHeader>
                    <CardTitle>Worflow status</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap gap-2">
                        <WBtn label="Start Proposals" ws="startProposalsRegistering" enabled={status === 0} />
                        <WBtn label="End Proposals"   ws="endProposalsRegistering"   enabled={status === 1} />
                        <WBtn label="Start Voting"    ws="startVotingSession"        enabled={status === 2} />
                        <WBtn label="End Voting"      ws="endVotingSession"          enabled={status === 3} />
                        <WBtn label="Tally Votes"     ws="tallyVotes"                enabled={status === 4} />
                    </div>
                </CardContent>
            </Card>

            {status === 5 && (
                <div className="text-sm">
                    <div className="font-semibold">Result</div>
                    {winningProposalID !== undefined ? (
                        <div>
                            ID de la Proposition gagnante: {winningProposalID.toString()}
                        </div>
                    ) : (
                        <div>—</div>
                    )}
                </div>
            )}

            {status === 0 && (
                <Card>
                    <CardHeader><CardTitle>Add a voter</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex gap-2">
                            <Input
                                placeholder="0x… voter address"
                                value={addr}
                                onChange={(e) => setAddr(e.target.value)}
                                disabled={adding}
                            />
                            <Button onClick={runAddVoter} disabled={!addr || adding}>
                                {adding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Add voter
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
};