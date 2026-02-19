//const e = require("express");

var alreadyChosenPlayers;
var chosenPlayer;
var screenshotNameChoice;
var socket = io();

var hasJoined = false;
var hasUploaded = false;

var nameChoices = [];
var submitted = false;
var roundScore = 0;

var currentScores;

var currentRevelations;

const form = document.getElementById("new_document_attachment");
const fileInput = document.getElementById("imageInput");

var imageFileNames = {
    "Dirt": "/characters/Dirt.png",
    "DOG": "/characters/DOG.png",
    "Doggie Golbat Fan": "/characters/DoggieGolbatFan.png",
    "Doggie Golbat Fan Fan": "/characters/DoggieGolbatFanFan.png",
    "Higuy": "/characters/Higuy.png",
    "LaBordone": "/characters/LaBordone.png",
    "Larceny Charge": "/characters/LarcenyCharge.png",
    "Menns": "/characters/Menns.png",
    "Pondylus": "/characters/Pondylus.png",
    "Yeti": "/characters/Yeti.png",
    "Brobama": "/characters/Brobama.png",
    "Skopje": "/characters/Skopje.png",
    "Society's Hangnail": "/characters/SocietysHangnail.png",
    "deleted user": "/characters/DeletedUser.png",
    "indianmaster369": "/characters/Indianmaster.png"
}

window.addEventListener('paste', e => {
    fileInput.files = e.clipboardData.files;
});

$(document).ready(function() {

    $("#mainMenu").click(function() {
        location.reload();
    });

    $(".player-choice").each(function() {
        $(this).attr("style", "width:80px");
    });

    $(".player-choice").click(function() {
        if (!$(this).hasClass("disabled") && !hasJoined) {
            $(".player-choice").each(function() {
                $(this).attr("style", "width:80px");
            });

            $("#j").attr("style", "display:block");

            $(this).attr("style", "width:100px");
            chosenPlayer = $(this).data("name");
            $("#player-choice-name").text(chosenPlayer);
            $("#choose-image").attr("style", "display:none");
        }
    });

    $("#start").css({
        opacity: 0
    });
    $("#start").animate({
        opacity: 1
    }, 200);

    socket.on("disablePlayer", function(res) {
        // disable this player
        $(".player-choice").each(function() {
            var name = $(this).data("name");

            if (res == name) {
                disablePlayer(name);
            }
        });

    });

    socket.on("enablePlayer", function(res) {
        // enable this player
        $(".player-choice").each(function() {
            var name = $(this).data("name");

            if (res == name) {
                enablePlayer(name);
            }
        });

    });

    socket.on("revelations", function(res) {
        currentRevelations = res;
        revelations($("#revelations"));
    });

    socket.on("allNamesSubmitted", function(res) {
        $("#match").attr("style", "display:none");
        $("#leaderboard").attr("style", "display:block");
        $("#nextRound").attr("style", "display:block;");
        $("#nextSuccess").attr("style", "display:none;");
        $("#round-score").text("You got " + roundScore + " right this round");
    });

    socket.on("endGame", function(res) {
        $("#match").attr("style", "display:none");
        $("#leaderboard").attr("style", "display:none");
        $("#gameOver").attr("style", "display:block");

        var winner = Object.keys(currentScores)[0];

        revelations($("#finalRevelations"));

        $("#winner").text(winner + " won!");

        var finalScoreboard = $("#finalScoreboard");

        finalScoreboard.html("");

        for (const [key, value] of Object.entries(currentScores)) {
            finalScoreboard.append("<p>" + key + " : " + value + "</p>");
        }
    });

    socket.on("roundScore", function(res) {
        roundScore = res;
    });

    socket.on("setScoreboard", function(res) {
        currentScores = res;
        var scoreboard = $("#scoreboard");

        scoreboard.html("");

        for (const [key, value] of Object.entries(currentScores)) {
            scoreboard.append("<p>" + key + " : " + value + "</p>");
        }
    });

    socket.on("start", function(res) {
        if (hasJoined) {
            hasUploaded = false;

            $("#start").attr("style", "display:none;");
        }
    });

    $("#nextRound").click(function() {
        socket.emit("nextRound");

        $("#nextRound").attr("style", "display:none;");
        $("#nextSuccess").attr("style", "display:block;");

        $("html, body").animate({ scrollTop: $(document).height() }, "slow");
    })

    $("#submitNames").click(function() {
        if (submitted) {
            return;
        }

        var nameSubmission = [];

        nameChoices.forEach(function(choice) {
            nameSubmission.push(choice.val());
        });

        console.log(nameSubmission);

        socket.emit("submitNames", nameSubmission);
        submitted = true;

        $("html, body").animate({ scrollTop: $(document).height() }, "slow");

        $("#submitSuccess").attr("style", "display:block;");
    });

    $(".screenshot-choice").click(function() {
        $(".screenshot-choice").each(function() {
            $(this).attr("style", "width:80px");
        });

        $("#choose-image").attr("style", "display:block");

        $(this).attr("style", "width:100px");
        var imgPath = $(this).data("image-path");
        screenshotNameChoice = $(this).data("name");
        $("#screenshot-choice-name").text(screenshotNameChoice);
    });

    socket.on("beginRound", function(res) {
        nameChoices = [];

        roundScore = 0;

        $(".screenshot-choice").each(function() {
            $(this).attr("style", "width:80px");
        });

        $("#screenshot-choice-name").text("");
        $("#revelations").html("");
        $("#finalRevelations").html("");

        $("#match").attr("style", "display:none");
        $("#leaderboard").attr("style", "display:none");
        $("#screenshots").attr("style", "display:block;");
        $("#choose-image").attr("style", "display:none");
        $("#uploadSuccess").attr("style", "display:none;");
        $("#uploadedImages").html("");

        var instance = new SocketIOFileUpload(socket);
        //document.getElementById("file_button").addEventListener("click", instance.prompt, false);
        instance.listenOnSubmit(document.getElementById("uploadImageButton"), document.getElementById("imageInput"));

        instance.addEventListener("start", function(event) {
            event.file.meta.screenshotNameChoice = screenshotNameChoice;
        });

        fileInput.value = '';

        /*fileInput.addEventListener('change', () => {
          form.submit();
        });*/
    });

    socket.on("allUploaded", function(res) {
        $("#screenshots").attr("style", "display:none;");
        $("#match").attr("style", "display:block;");
        $("#submitSuccess").attr("style", "display:none;");

        submitted = false;

        var currentSelectionId = 0;
        res.forEach(element => {
            $("#uploadedImages").append("<img class='image-selection' src='" + element + "'>");

            var selection = '<select class="name-selection" name="Who said it" id="selection' + currentSelectionId + '">' +
                '<option value="Dirt">Dirt</option>' +
                '<option value="DOG">DOG</option>' +
                '<option value="Doggie Golbat Fan">Doggie Golbat Fan</option>' +
                '<option value="Doggie Golbat Fan Fan">Doggie Golbat Fan Fan</option>' +
                '<option value="Higuy">Higuy</option>' +
                '<option value="LaBordone">LaBordone</option>' +
                '<option value="Larceny Charge">Larceny Charge</option>' +
                '<option value="Menns">Menns</option>' +
                '<option value="Pondylus">Pondylus</option>' +
                '<option value="Yeti">Yeti</option>' +
                '<option value="Brobama">Brobama</option>' +
                '<option value="Skopje">Skopje</option>' +
                '<option value="Society\'s Hangnail">Society\'s Hangnail</option>' +
                '<option value="deleted user">deleted user</option>' +
                '<option value="indianmaster369">indianmaster369</option>' +
                '</select>';

            $("#uploadedImages").append(selection);

            nameChoices.push($("#selection" + currentSelectionId));

            currentSelectionId++;
        });
    });

    socket.on("uploadSuccessful", function(res) {
        $("#uploadSuccess").attr("style", "display:inherit;");
        $("#file_button").attr("style", "display:none;");
    });

    socket.on("getChosen", function(res) {
        alreadyChosenPlayers = res;

        // disable already chosen players
        $(".player-choice").each(function() {
            var name = $(this).data("name");

            alreadyChosenPlayers.forEach(element => {
                if (element == name) {
                    disablePlayer(name);
                }
            });
        });
    });

    $("#form").on("submit", function(event) {
        event.preventDefault();
        join($("#s").val());
        return false;
    });

    $("#st").click(function() {
        socket.emit("startGame");
    });
});

function revelations(revelationDiv) {
    Object.keys(currentRevelations).forEach(function(filename) {
        var trueName = currentRevelations[filename];
        var playerPath = imageFileNames[trueName];

        var html = '<div class="row">' +
            '<div class="column">' +
            '<img src="' + playerPath + '" style="width:30%">' +
            '</div>' +
            '<div class="column">' +
            '<img src="uploads/' + filename + '" style="width:90%">' +
            '</div>' +
            '</div>' +
            '<hr class="solid">';

        revelationDiv.append(html);
    });
}

function disablePlayer(name) {
    console.log("disabling " + name);
    $('.player-choice[data-name="' + name + '"]').addClass("disabled");
}

function enablePlayer(name) {
    console.log("enabling " + name);
    $('.player-choice[data-name="' + name + '"]').removeClass("disabled");
}

function join() {
    if (hasJoined) {
        return;
    }

    if (chosenPlayer == "Larceny Charge") {
        window.location.href = "https://www.pornhub.com/view_video.php?viewkey=ph5b78295477cb6";
    }

    socket.emit("choosePlayer", chosenPlayer);
    if (chosenPlayer == "" || chosenPlayer == null) {
        notify("Please choose a character", "#ff3333");
        return;
    }
    socket.on("alreadyChosen", function() {
        notify("This character has already been chosen!", "#ff3333");
    });
    socket.on("gameAlreadyStarted", function() {
        notify("The game has already started!", "#ff3333");
    });
    socket.on("needMorePlayers", function() {
        notify("Need at least 2 players!", "#ff3333");
    });
    socket.on("goodPlayer", function(res) {
        hasJoined = true;
        $("#j").attr("style", "display:none;");
        $("#locked").attr("style", "display:block;");
    });
    socket.on("owner", function(res) {
        console.log("I AM OWNER");
        $("#st").attr("style", "display:block;");
    })
}

function notify(message, color) {
    var box = $("#notify-box");
    box.html(message);
    if (color == null) {
        color = "#27de00";
    }
    box.css("background-color", color);
    box.css("height", "auto");
    var height = box.css("height");
    box.css("height", "5px");
    box.animate({
        height: height
    }, 300);
}